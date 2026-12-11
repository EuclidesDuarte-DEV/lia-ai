import SwiftUI
import WebKit
import ReplayKit
import AVKit

private let group = "group.dev.liaai.mobile"
private let host = "lia-ai.educamaisdigital.workers.dev"
@main struct LIAApp: App { var body: some Scene { WindowGroup { CompanionView() } } }
struct CompanionView: View {
 @StateObject private var bridge = CompanionWeb()
 @AppStorage("liaSiriScreenConsent") private var siriConsent = false
 @State private var showAvatar = false
 @State private var broadcastStatus = "Tela não autorizada"
 @State private var liveCapture = false
 private let heartbeatTimer=Timer.publish(every:1,on:.main,in:.common).autoconnect()
 @State private var status = "Inicie a transmissão autorizada; nenhuma imagem é enviada automaticamente."
 var body: some View {
  VStack(spacing: 8) {
   HStack { Text("LIA AI Mobile").bold(); Spacer(); Text("Compartilhar tela inteira").font(.caption); BroadcastPicker().frame(width: 48,height: 44).accessibilityLabel("Autorizar captura do sistema") }
   Text(broadcastStatus).font(.caption).foregroundColor(liveCapture ? .green : .secondary)
   Button(showAvatar ? "Ocultar vídeo" : "Abrir avatar flutuante") { showAvatar.toggle() }
   if showAvatar { NativeAvatar().frame(height: 170) }
   Toggle("Autorizar Siri e Atalhos da LIA", isOn: $siriConsent).font(.subheadline)
   Text("Use Conversar com LIA AI para conversar sem captura. Para ver a tela, inicie ReplayKit e use Perguntar sobre a tela com LIA AI. Uma imagem por pergunta; evite dados privados. A Siri pode aparecer na captura.").font(.caption)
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
   Button("Cancelar captura pendente"){UserDefaults(suiteName:group)?.removeObject(forKey:"captureAt");if let folder=FileManager.default.containerURL(forSecurityApplicationGroupIdentifier:group){try? FileManager.default.removeItem(at:folder.appendingPathComponent("screen.jpg"))};status="Para encerrar a transmissão, use a Central de Controle."}
   Text(status).font(.caption)
   WebHost(bridge:bridge)
  }.padding(8).onReceive(heartbeatTimer){_ in refreshCapture()}.onAppear{refreshCapture()}
 }
 private func refreshCapture(){guard let d=UserDefaults(suiteName:group),FileManager.default.containerURL(forSecurityApplicationGroupIdentifier:group) != nil else{liveCapture=false;broadcastStatus="App Group indisponível. Verifique a assinatura.";return};let age=Date().timeIntervalSince1970-d.double(forKey:"broadcastHeartbeat");liveCapture=d.bool(forKey:"broadcastActive") && age>=0 && age<15;broadcastStatus=liveCapture ? "Tela autorizada · capture somente ao perguntar" : "Tela não autorizada ou transmissão pausada"}
}
struct BroadcastPicker:UIViewRepresentable {
 func makeUIView(context:Context)->RPSystemBroadcastPickerView {let p=RPSystemBroadcastPickerView();p.preferredExtension="dev.liaai.mobile.broadcast";p.showsMicrophoneButton=false;return p}
 func updateUIView(_ uiView:RPSystemBroadcastPickerView,context:Context){}
}
final class CompanionWeb:NSObject,ObservableObject,WKNavigationDelegate {
 let web=WKWebView()
 override init(){super.init();web.navigationDelegate=self;web.load(URLRequest(url:URL(string:"https://"+host+"/conversar")!))}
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
 func updateUIViewController(_ c:AVPlayerViewController,context:Context){}
 class Coordinator {var looper:AVPlayerLooper?}
 func makeCoordinator()->Coordinator{Coordinator()}
 static func dismantleUIViewController(_ c:AVPlayerViewController,coordinator:Coordinator){c.player?.pause();try? AVAudioSession.sharedInstance().setActive(false,options:.notifyOthersOnDeactivation)}
}
