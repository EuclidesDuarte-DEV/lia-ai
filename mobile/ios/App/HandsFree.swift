import AVFoundation
import Speech
import UIKit
import SwiftUI

// Keep recognition buffers off the UI thread. Discard all input while waiting
// for LIA or playing its answer so speaker output cannot trigger another turn.
private final class InputGate: @unchecked Sendable {
 private let lock=NSLock()
 private var request:SFSpeechAudioBufferRecognitionRequest?
 func route(_ next:SFSpeechAudioBufferRecognitionRequest?) {
  lock.lock();request=next;lock.unlock()
 }
 func install(_ node:AVAudioInputNode, format:AVAudioFormat) {
  node.installTap(onBus:0,bufferSize:1024,format:format) { [weak self] buffer,_ in
   guard let self else{return}
   self.lock.lock();defer{self.lock.unlock()}
   self.request?.append(buffer)
  }
 }
}

@MainActor final class HandsFree:NSObject,ObservableObject,AVSpeechSynthesizerDelegate {
 @Published private(set) var running=false
 @Published private(set) var withScreen=false
 @Published private(set) var phase="idle"
 @Published private(set) var status="Diga “LIA” antes de cada pergunta."
 @Published private(set) var reply=""
 private let engine=AVAudioEngine()
 private let input=InputGate()
 private let speaker=AVSpeechSynthesizer()
 private let recognizer=SFSpeechRecognizer(locale:Locale(identifier:"pt-BR"))
 private var speech:SFSpeechRecognitionTask?
 private var turn:Task<Void,Never>?
 private var timeout:Task<Void,Never>?
 private var pause:Task<Void,Never>?
 private var until:Date = .distantPast
 private var utterance:AVSpeechUtterance?
 private var epoch=0,round=0,retries=0
 private var tapped=false
 private var sessionActive=false
 private var activeThread:String?
 private var call=UUID()
 private var observers:[NSObjectProtocol]=[]

 private func observeSession(){
  let nc=NotificationCenter.default
  for event in [AVAudioSession.interruptionNotification, AVAudioSession.mediaServicesWereResetNotification, UIApplication.protectedDataWillBecomeUnavailableNotification, AVAudioSession.routeChangeNotification] {
   observers.append(nc.addObserver(forName:event,object:nil,queue:.main){[weak self] note in
    if note.name==AVAudioSession.routeChangeNotification {
     let reason=note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt
     guard reason==AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue else{return}
    }
    Task { @MainActor in self?.end("Chamada interrompida. Reative quando quiser.") }
   })
  }
 }
 @discardableResult func checkScreen()->Bool {
  if withScreen && (ScreenQuestion.voiceSession != call || ScreenQuestion.voiceBroadcast==nil || ScreenQuestion.voiceBroadcast != ScreenQuestion.liveBroadcastID()){
   end("Tela interrompida. Autorize outra transmissão para continuar.")
   return false
  }
  return true
 }
 func start(withScreen requested:Bool=false){
  guard !running,UIApplication.shared.applicationState == .active else{return}
  guard let recognizer,recognizer.isAvailable,recognizer.supportsOnDeviceRecognition else{
   status="Reconhecimento local pt-BR indisponível. Use o chat por notificação.";return
  }
  let selected=requested ? ScreenQuestion.liveBroadcastID() : nil
  guard !requested || selected != nil else{status="Autorize a transmissão da tela no iPhone primeiro.";return}
  epoch+=1
  let ticket=epoch
  running=true;phase="idle";reply="";status="Autorize a fala e o microfone…"
  activeThread=UserDefaults.standard.string(forKey:"liaActiveThread")
  turn=Task { @MainActor [weak self] in
   guard let self else{return}
   let speechOK=await withCheckedContinuation { (c:CheckedContinuation<Bool,Never>) in
    SFSpeechRecognizer.requestAuthorization{c.resume(returning:$0 == .authorized)}
   }
   guard ticket==epoch else{return}
   guard speechOK else{end("Autorize o reconhecimento de fala nos Ajustes.");return}
   let audio=AVAudioSession.sharedInstance()
   let granted=await withCheckedContinuation { (c:CheckedContinuation<Bool,Never>) in
    audio.requestRecordPermission{c.resume(returning:$0)}
   }
   guard ticket==epoch else{return}
   guard granted,UIApplication.shared.applicationState != .background,UIApplication.shared.isProtectedDataAvailable else{
    end("Inicie no app com o microfone autorizado.");return
   }
   guard !requested || selected==ScreenQuestion.liveBroadcastID() else{end("A transmissão mudou. Autorize novamente.");return}
   do{
    try audio.setCategory(.playAndRecord,mode:.default,options:[.defaultToSpeaker,.allowBluetooth])
    try audio.setActive(true)
    sessionActive=true
    let node=engine.inputNode
    let format=node.outputFormat(forBus:0)
    guard format.sampleRate>0,format.channelCount>0 else{end("Não encontrei um microfone disponível.");return}
    input.install(node,format:format);tapped=true
    engine.prepare();try engine.start()
    observeSession()
    speaker.delegate=self
    call=UUID();ScreenQuestion.voiceSession=call
    ScreenQuestion.voiceBroadcast=selected;withScreen=requested
    until=Date().addingTimeInterval(180);retries=0
    listen()
   }catch{end("Não consegui iniciar o áudio. Verifique o microfone e tente de novo.")}
  }
 }
 private func clearRecognition(){
  round+=1
  input.route(nil);pause?.cancel();pause=nil;timeout?.cancel();timeout=nil
  speech?.cancel();speech=nil
 }
 private func listen(){
  clearRecognition()
  guard running,checkScreen() else{return}
  guard Date()<until else{end("A chamada foi encerrada por inatividade.");return}
  guard let recognizer,recognizer.isAvailable,recognizer.supportsOnDeviceRecognition,engine.isRunning else{
   end("A escuta local foi interrompida.");return
  }
  let request=SFSpeechAudioBufferRecognitionRequest()
  request.requiresOnDeviceRecognition=true;request.shouldReportPartialResults=true
  request.contextualStrings=["Lia","Lia encerrar"]
  let generation=round
  status=(withScreen ? "Voz e tela · " : "Ouvindo · ")+"diga “LIA” e a pergunta, ou “LIA, encerrar”.";phase="listening"
  speech=recognizer.recognitionTask(with:request){[weak self] result,error in
   let text=result?.bestTranscription.formattedString ?? ""
   let final=result?.isFinal == true
   let code=(error as NSError?)?.code
   Task { @MainActor in
    guard let self,self.running,self.round==generation else{return}
    if let code {
     if code != 1110 {self.retries+=1}
     if self.retries>2 {self.end("Falha ao reconhecer a fala. Use o chat por notificação.");return}
     self.restart();return
    }
    self.pause?.cancel()
    guard !text.isEmpty else{if final{self.restart()};return}
    self.retries=0
    if final {self.accept(text);return}
    self.pause=Task { @MainActor in
     try? await Task.sleep(nanoseconds:1_450_000_000)
     if !Task.isCancelled && self.round==generation {self.accept(text)}
    }
   }
  }
  input.route(request)
  timeout=Task { @MainActor in
   try? await Task.sleep(nanoseconds:45_000_000_000)
   if !Task.isCancelled && round==generation {restart()}
  }
 }
 private func restart(){
  clearRecognition()
  let ticket=epoch
  turn=Task { @MainActor in
   try? await Task.sleep(nanoseconds:400_000_000)
   if !Task.isCancelled && ticket==epoch {listen()}
  }
 }
 private func accept(_ text:String){
  clearRecognition()
  switch VoiceCommand.parse(text){
  case .ignore: restart()
  case .stop: end("Conversa por voz encerrada.")
  case .ask(let question):
   guard checkScreen() else{return}
   guard activeThread==UserDefaults.standard.string(forKey:"liaActiveThread") else{end("Conversa alterada. Inicie a chamada novamente.");return}
   phase="thinking";status="Consultando a LIA…";reply=""
   let ticket=epoch
   turn=Task { @MainActor in
    guard running,ticket==epoch,!Task.isCancelled,checkScreen() else{return}
    let answer=await ScreenQuestion.run(question,visual:withScreen,voice:call)
    guard running,ticket==epoch,!Task.isCancelled,checkScreen() else{return}
    guard activeThread==UserDefaults.standard.string(forKey:"liaActiveThread") else{end("Conversa alterada.");return}
    reply=answer
    let phrase=AVSpeechUtterance(string:answer.replacingOccurrences(of:"**",with:""))
    phrase.voice=AVSpeechSynthesisVoice(language:"pt-BR")
    utterance=phrase;phase="speaking";status="Respondendo em voz alta…"
    speaker.speak(phrase)
   }
  }
 }
 nonisolated func speechSynthesizer(_ synthesizer:AVSpeechSynthesizer,didFinish utterance:AVSpeechUtterance){
  let id=ObjectIdentifier(utterance)
  Task { @MainActor [weak self] in
   guard let self,let current=self.utterance,ObjectIdentifier(current)==id,self.running else{return}
   self.utterance=nil;self.until=Date().addingTimeInterval(180);self.restart()
  }
 }
 func interrupt(){
  guard running && (phase=="speaking" || phase=="thinking") else{return}
  turn?.cancel();utterance=nil;speaker.stopSpeaking(at:.immediate);restart()
 }
 func end(_ reason:String="Microfone desligado."){
  guard running else{return}
  running=false;epoch+=1
  ScreenQuestion.finishVoice(call);withScreen=false
  turn?.cancel();turn=nil;clearRecognition()
  observers.forEach{NotificationCenter.default.removeObserver($0)};observers=[]
  engine.stop()
  if tapped {engine.inputNode.removeTap(onBus:0);tapped=false}
  utterance=nil;speaker.stopSpeaking(at:.immediate)
  if sessionActive {
   let audio=AVAudioSession.sharedInstance()
   try? audio.setCategory(.playback,mode:.moviePlayback,options:[.mixWithOthers])
   sessionActive=false
  }
  reply="";status=reason;phase="idle"
 }
}
