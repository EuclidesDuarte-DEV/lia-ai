import SwiftUI
import WebKit
import ReplayKit
import AVKit

private let group = "group.dev.liaai.mobile"
private let host = "lia-ai.educamaisdigital.workers.dev"
@main struct LIAApp: App { @UIApplicationDelegateAdaptor(CompanionNotifications.self) private var notifications; var body: some Scene { WindowGroup { CompanionView() } } }
struct CompanionView: View {
 @StateObject private var bridge = CompanionWeb()
 @AppStorage("liaSiriScreenConsent") private var siriConsent = false
 @StateObject private var avatar = HomeAvatar()
 @State private var showAvatar = false
 @AppStorage("liaNotificationChat") private var notificationChat = false
 @State private var broadcastStatus = "Tela não autorizada"
 @State private var liveCapture = false
 private let heartbeatTimer=Timer.publish(every:1,on:.main,in:.common).autoconnect()
 @State private var status = "Inicie a transmissão autorizada; nenhuma imagem é enviada automaticamente."
 var body: some View {
  VStack(spacing: 8) {
   HStack { Text("LIA AI Mobile").bold(); Spacer(); Text("Ativar acompanhamento").font(.caption); BroadcastPicker().frame(width: 48,height: 44).accessibilityLabel("Autorizar captura do sistema") }
   Text(broadcastStatus).font(.caption).foregroundColor(liveCapture ? .green : .secondary)
   Button(showAvatar ? "Encerrar avatar" : "Abrir avatar flutuante") {
    if showAvatar {avatar.finish()}
    showAvatar.toggle()
   }
   if showAvatar {
    HStack {
     NativeAvatar(model:avatar).frame(width:94,height:150)
     VStack(alignment:.leading,spacing:6) {
      Text(avatar.message).font(.caption)
      if avatar.supported {
       Button(avatar.active ? "Recolher vídeo" : "Flutuar na Tela de Início") { avatar.toggle() }
        .disabled(!avatar.active && !avatar.ready).buttonStyle(.borderedProminent)
      }
     }
    }
   }
   ScrollView {
   VStack(spacing:8) {
   Toggle("Autorizar Siri e Atalhos da LIA", isOn: $siriConsent).font(.subheadline)
   Button(notificationChat ? "Reabrir chat nas notificações" : "Ativar chat fora da LIA") {
    Task { let enabled=await CompanionNotifications.enable();notificationChat=enabled;status=enabled ? "Abra a Central de Notificações, mantenha pressionada a notificação da LIA e toque em Conversar." : "Autorize as notificações nos Ajustes do iPhone." }
   }.accessibilityIdentifier("lia-background-chat")
   if notificationChat { Button("Desativar chat externo") { CompanionNotifications.disable();notificationChat=false } }
   Text("Chat externo: texto ou ditado pela Central de Notificações. As respostas podem aparecer nas prévias do sistema; ajuste a privacidade nos Ajustes.").font(.caption)
   VStack(alignment:.leading,spacing:5){
    Text("Converse sem voltar à LIA").font(.subheadline).bold()
    Text("1. Ative Siri e Atalhos acima. 2. Abra o avatar flutuante. 3. Em outro aplicativo, diga ‘Siri, conversar com LIA AI’ para falar ou digitar sua pergunta.")
    Text("Para visão, inicie a transmissão do sistema e diga ‘Siri, perguntar sobre a tela com LIA AI’. Uma captura por pergunta. A Siri pode aparecer na captura; evite dados privados.")
    Button("Abrir Atalhos") { if let url=URL(string:"shortcuts://"){UIApplication.shared.open(url)} }
   }.font(.caption)
   Button("Capturar em 8 segundos") {
    guard liveCapture,let d = UserDefaults(suiteName: group), let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else {status="Inicie a transmissão do sistema primeiro.";return}
    try? FileManager.default.removeItem(at: folder.appendingPathComponent("screen.jpg"))
    d.set(Date().timeIntervalSince1970 + 8, forKey:"captureAt")
    status="Mude para o aplicativo desejado. Volte à LIA após a captura."
   }
   Button("Revisar captura na LIA") {
    guard let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else {return}
    let file = folder.appendingPathComponent("screen.jpg")
    guard let data = try? Data(contentsOf:file), data.count <= 285000, let attrs = try? FileManager.default.attributesOfItem(atPath:file.path), let date = attrs[.modificationDate] as? Date, Date().timeIntervalSince(date)<120 else {status="Nenhuma captura recente. Inicie ReplayKit e solicite outra.";try? FileManager.default.removeItem(at:file);return}
    guard bridge.send(data) else {status="Abra a conversa da LIA primeiro.";return}
    try? FileManager.default.removeItem(at:file)
    status="Revise o print e envie sua pergunta."
   }
   if liveCapture { Button("Encerrar acompanhamento") {
    let d=UserDefaults(suiteName:group)
    d?.set(true,forKey:"stopBroadcast");d?.removeObject(forKey:"intentCapture");d?.removeObject(forKey:"captureAt")
    siriConsent=false;CompanionNotifications.disable();notificationChat=false;avatar.finish();showAvatar=false;status="Encerrando a transmissão do sistema…"
   }}
   Button("Cancelar captura pendente"){UserDefaults(suiteName:group)?.removeObject(forKey:"captureAt");if let folder=FileManager.default.containerURL(forSecurityApplicationGroupIdentifier:group){try? FileManager.default.removeItem(at:folder.appendingPathComponent("screen.jpg"))};status="Para encerrar a transmissão, use a Central de Controle."}
   Text(status).font(.caption)
   Text("Na Tela de Início, mantenha uma área vazia pressionada. Em Editar, escolha Adicionar Widget e procure LIA AI. O widget abre a conversa sem ligar a captura.").font(.caption)
   }
   }.frame(maxHeight:showAvatar ? 145 : 320)
   WebHost(bridge:bridge).frame(minHeight:90)
  }.padding(8).onReceive(heartbeatTimer){_ in refreshCapture();if showAvatar{bridge.refreshAvatarPhase();avatar.update(bridge.phase)}}.onAppear{refreshCapture()}.onOpenURL { url in
   if url.scheme=="liaai" && url.host=="avatar" {showAvatar=true}
   else if url.scheme=="liaai" && url.host=="retomar" {bridge.resumeChat()}
   else {bridge.openCompanion(url)}
  }
 }
 private func refreshCapture(){guard let d=UserDefaults(suiteName:group),FileManager.default.containerURL(forSecurityApplicationGroupIdentifier:group) != nil else{liveCapture=false;broadcastStatus="App Group indisponível. Verifique a assinatura.";return};let age=Date().timeIntervalSince1970-d.double(forKey:"broadcastHeartbeat");liveCapture=d.bool(forKey:"broadcastActive") && age>=0 && age<15;broadcastStatus=liveCapture ? "Tela autorizada · capture somente ao perguntar" : "Tela não autorizada ou transmissão pausada"}
}
struct BroadcastPicker:UIViewRepresentable {
 func makeUIView(context:Context)->RPSystemBroadcastPickerView {let p=RPSystemBroadcastPickerView();p.preferredExtension="dev.liaai.mobile.broadcast";p.showsMicrophoneButton=false;return p}
 func updateUIView(_ uiView:RPSystemBroadcastPickerView,context:Context){}
}
final class CompanionWeb:NSObject,ObservableObject,WKNavigationDelegate {
 @Published private(set) var phase="idle"
 func refreshAvatarPhase(){
  guard trusted(web.url) else{phase="idle";return}
  web.evaluateJavaScript("document.getElementById('portrait')?.dataset.avatarState || 'idle'"){[weak self] value,_ in
   guard let self,let value=value as? String,["idle","listening","speaking","thinking","reflecting"].contains(value),value != self.phase else{return}
   self.phase=value
  }
 }
 // Keep the local camera preview inline. WKWebView and iOS prompt on demand.
 let web:WKWebView = {
  let configuration=WKWebViewConfiguration()
  configuration.allowsInlineMediaPlayback=true
  return WKWebView(frame:.zero,configuration:configuration)
 }()
 private var threadObservation:NSKeyValueObservation?
 override init(){super.init();UserDefaults.standard.removeObject(forKey:"liaActiveThread");web.navigationDelegate=self;threadObservation=web.observe(\.url,options:[.new]){[weak self] view,_ in self?.updateThread(view.url)};web.load(URLRequest(url:URL(string:"https://"+host+"/conversar")!))}
 func resumeChat(){
  // The widget passes no thread or credentials. Keep the active chat in its own web session.
  if !trusted(web.url) || web.url?.path != "/conversar" {
   web.load(URLRequest(url:URL(string:"https://"+host+"/conversar")!))
  }
 }
 func openCompanion(_ url:URL){
  guard url.scheme=="liaai",url.host=="acompanhar" else{return}
  var destination=URLComponents(string:"https://"+host+"/conversar")!
  if let id=URLComponents(url:url,resolvingAgainstBaseURL:false)?.queryItems?.first(where:{$0.name=="chat"})?.value,UUID(uuidString:id) != nil {
   destination.queryItems=[URLQueryItem(name:"chat",value:id.lowercased())]
  }
  if let address=destination.url {web.load(URLRequest(url:address))}
 }
 private func updateThread(_ url:URL?){
  let id=url.flatMap{URLComponents(url:$0,resolvingAgainstBaseURL:false)}?.queryItems?.first(where:{$0.name=="chat"})?.value
  UserDefaults.standard.set(trusted(url) ? id.flatMap{UUID(uuidString:$0)?.uuidString.lowercased()} : nil,forKey:"liaActiveThread")
 }
 func webView(_ webView:WKWebView,didCommit navigation:WKNavigation!){updateThread(webView.url)}
 func trusted(_ url:URL?)->Bool {url?.scheme=="https" && url?.host==host && (url?.port==nil || url?.port==443) && url?.user==nil}
 func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){decisionHandler(trusted(action.request.url) ? .allow : .cancel)}
 func send(_ data:Data)->Bool {
  guard trusted(web.url) else{return false}
  let frame="data:image/jpeg;base64,"+data.base64EncodedString()
  guard frame.count<=380000 else{return false}
  web.callAsyncJavaScript("window.dispatchEvent(new CustomEvent('lia-native-screenshot',{detail:frame}))",arguments:["frame":frame],in:nil,in:.page){_ in}
  return true
 }
}
struct WebHost:UIViewRepresentable {
 let bridge:CompanionWeb
 func makeUIView(context:Context)->WKWebView{bridge.web}
 func updateUIView(_ uiView:WKWebView,context:Context){}
}

final class AvatarSurface:UIView {
 override class var layerClass: AnyClass { AVPlayerLayer.self }
 var videoLayer:AVPlayerLayer { layer as! AVPlayerLayer }
}

@MainActor final class HomeAvatar:NSObject,ObservableObject,AVPictureInPictureControllerDelegate {
 private let player=AVQueuePlayer()
 private var loop:AVPlayerLooper?
 private var pip:AVPictureInPictureController?
 private var observation:NSKeyValueObservation?
 private var current="",wanted="idle"
 private var closing=false
 @Published private(set) var active=false
 @Published private(set) var ready=false
 @Published private(set) var message="Preparando o vídeo da LIA…"
 let supported=AVPictureInPictureController.isPictureInPictureSupported()

 func attach(_ view:AvatarSurface){
  closing=false
  view.videoLayer.player=player
  view.videoLayer.videoGravity = .resizeAspect
  player.isMuted=true
  let session=AVAudioSession.sharedInstance()
  do {
   try session.setCategory(.playback,mode:.moviePlayback,options:[.mixWithOthers])
   try session.setActive(true)
  } catch {message="O sistema não liberou a sessão de vídeo."}
  update(wanted)
  guard supported, let controller=AVPictureInPictureController(playerLayer:view.videoLayer) else {
   message="PiP indisponível aqui. Adicione o widget LIA AI à Tela de Início."
   return
  }
  pip=controller
  controller.delegate=self
  controller.canStartPictureInPictureAutomaticallyFromInline=true
  observation=controller.observe(\.isPictureInPicturePossible,options:[.initial,.new]) { [weak self] controller,_ in
   Task { @MainActor [weak self] in
    guard let self,self.pip === controller,!self.closing,!self.active else{return}
    self.ready=controller.isPictureInPicturePossible
    self.message=self.ready ? "Toque para levar o vídeo para fora da LIA." : "PiP ainda não liberado pelo sistema. O widget continua disponível."
   }
  }
 }
 func update(_ phase:String){
  wanted=phase
  // Keep a stable video layer and active track while the system owns PiP.
  guard !closing,!active,current != phase else{return}
  let name=["speaking":"lia-falando","thinking":"lia-pensando-mudo","reflecting":"lia-pensando-v2","listening":"lia-ouvindo"][phase] ?? "lia-parada"
  let url=Bundle.main.url(forResource:name,withExtension:"mp4") ?? URL(string:"https://"+host+"/static/videos/"+name+".mp4")!
  current=phase
  loop?.disableLooping()
  player.removeAllItems()
  loop=AVPlayerLooper(player:player,templateItem:AVPlayerItem(url:url))
  player.play()
 }
 func toggle(){
  guard let controller=pip,!closing else{return}
  if controller.isPictureInPictureActive {controller.stopPictureInPicture();return}
  guard controller.isPictureInPicturePossible else {message="O iOS não permite abrir o PiP agora.";return}
  player.play()
  controller.startPictureInPicture()
 }
 func pictureInPictureControllerDidStartPictureInPicture(_ controller:AVPictureInPictureController){
  guard !closing,controller === pip else{controller.stopPictureInPicture();return}
  active=true
  message="PiP ativo. Arraste o vídeo para um canto. A captura é separada."
 }
 func pictureInPictureControllerDidStopPictureInPicture(_ controller:AVPictureInPictureController){
  guard !closing,controller === pip else{return}
  active=false;ready=controller.isPictureInPicturePossible
  message="Vídeo de volta à LIA."
  update(wanted)
 }
 func pictureInPictureController(_ controller:AVPictureInPictureController,failedToStartPictureInPictureWithError error:Error){
  guard !closing,controller === pip else{return}
  active=false;ready=controller.isPictureInPicturePossible
  message="O iOS não abriu o PiP. Confira os ajustes de vídeo ou use o widget."
 }
 func pictureInPictureController(_ controller:AVPictureInPictureController,restoreUserInterfaceForPictureInPictureStopWithCompletionHandler completionHandler:@escaping (Bool)->Void){
  completionHandler(!closing && controller === pip)
 }
 func finish(){
  guard !closing else{return}
  closing=true;observation=nil
  pip?.stopPictureInPicture();pip?.delegate=nil;pip=nil
  loop?.disableLooping();loop=nil;player.pause();player.removeAllItems()
  current="";wanted="idle";active=false;ready=false;message="Preparando o vídeo da LIA…"
  try? AVAudioSession.sharedInstance().setActive(false,options:.notifyOthersOnDeactivation)
 }
}
struct NativeAvatar:UIViewRepresentable {
 let model:HomeAvatar
 func makeUIView(context:Context)->AvatarSurface {
  let surface=AvatarSurface()
  model.attach(surface)
  return surface
 }
 func updateUIView(_ view:AvatarSurface,context:Context){}
 static func dismantleUIView(_ view:AvatarSurface,coordinator:()){view.videoLayer.player=nil}
}
