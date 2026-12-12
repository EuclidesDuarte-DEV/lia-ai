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
   Button(showAvatar ? "Ocultar vídeo" : "Abrir avatar flutuante") { showAvatar.toggle() }
   if showAvatar { NativeAvatar(phase:bridge.phase).frame(height: 170) }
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
    siriConsent=false;CompanionNotifications.disable();notificationChat=false;showAvatar=false;status="Encerrando a transmissão do sistema…"
   }}
   Button("Cancelar captura pendente"){UserDefaults(suiteName:group)?.removeObject(forKey:"captureAt");if let folder=FileManager.default.containerURL(forSecurityApplicationGroupIdentifier:group){try? FileManager.default.removeItem(at:folder.appendingPathComponent("screen.jpg"))};status="Para encerrar a transmissão, use a Central de Controle."}
   Text(status).font(.caption)
   WebHost(bridge:bridge)
  }.padding(8).onReceive(heartbeatTimer){_ in refreshCapture();if showAvatar{bridge.refreshAvatarPhase()}}.onAppear{refreshCapture()}.onOpenURL{url in bridge.openCompanion(url)}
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
 let web=WKWebView()
 private var threadObservation:NSKeyValueObservation?
 override init(){super.init();UserDefaults.standard.removeObject(forKey:"liaActiveThread");web.navigationDelegate=self;threadObservation=web.observe(\.url,options:[.new]){[weak self] view,_ in self?.updateThread(view.url)};web.load(URLRequest(url:URL(string:"https://"+host+"/conversar")!))}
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

struct NativeAvatar:UIViewControllerRepresentable {
 let phase:String
 func makeUIViewController(context:Context)->AVPlayerViewController {
  let c=AVPlayerViewController()
  let player=AVQueuePlayer();context.coordinator.looper=AVPlayerLooper(player:player,templateItem:AVPlayerItem(url:URL(string:"https://lia-ai.educamaisdigital.workers.dev/static/videos/lia-parada.mp4")!));c.player=player
  c.allowsPictureInPicturePlayback=true
  c.canStartPictureInPictureAutomaticallyFromInline=true
  c.videoGravity = .resizeAspect
  try? AVAudioSession.sharedInstance().setCategory(.playback,mode:.moviePlayback)
  try? AVAudioSession.sharedInstance().setActive(true)
  c.player?.isMuted=true
  // AVPlayerLooper queues the next item before the loop boundary.
  c.player?.play()
  return c
 }
 func updateUIViewController(_ c:AVPlayerViewController,context:Context){
  guard context.coordinator.phase != phase, let player=c.player as? AVQueuePlayer else{return}
  let clip=["speaking":"lia-falando","thinking":"lia-pensando-mudo","reflecting":"lia-pensando-v2","listening":"lia-ouvindo"][phase] ?? "lia-parada"
  let url=URL(string:"https://"+host+"/static/videos/"+clip+".mp4")!
  context.coordinator.phase=phase;context.coordinator.looper?.disableLooping();player.removeAllItems()
  context.coordinator.looper=AVPlayerLooper(player:player,templateItem:AVPlayerItem(url:url));player.play()
 }
 class Coordinator {var phase="idle";var looper:AVPlayerLooper?}
 func makeCoordinator()->Coordinator{Coordinator()}
 static func dismantleUIViewController(_ c:AVPlayerViewController,coordinator:Coordinator){c.player?.pause();try? AVAudioSession.sharedInstance().setActive(false,options:.notifyOthersOnDeactivation)}
}
