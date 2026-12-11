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
 @State private var status = "Inicie a transmissão autorizada; nenhuma imagem é enviada automaticamente."
 var body: some View {
  VStack(spacing: 8) {
   HStack { Text("LIA AI Mobile").bold(); Spacer(); BroadcastPicker().frame(width: 48,height: 44) }
   Button(showAvatar ? "Ocultar vídeo" : "Abrir avatar flutuante") { showAvatar.toggle() }
   if showAvatar { NativeAvatar().frame(height: 170) }
   Toggle("Autorizar perguntas sobre a tela por Siri", isOn: $siriConsent).font(.subheadline)
   Text("Com ReplayKit ativo, diga à Siri para perguntar sobre a tela à LIA. Uma captura autorizada será enviada por pergunta. Evite senhas e informações privadas. A Siri pode aparecer na captura.").font(.caption)
   Button("Capturar em 8 segundos") {
    guard let d = UserDefaults(suiteName: group), let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else {status="Configure o App Group no Xcode.";return}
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
  }.padding(8)
 }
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
  c.player=AVPlayer(url:URL(string:"https://lia-ai.educamaisdigital.workers.dev/static/videos/lia-parada.mp4")!)
  c.allowsPictureInPicturePlayback=true
  c.canStartPictureInPictureAutomaticallyFromInline=true
  c.videoGravity = .resizeAspect
  try? AVAudioSession.sharedInstance().setCategory(.playback,mode:.moviePlayback)
  try? AVAudioSession.sharedInstance().setActive(true)
  c.player?.isMuted=true
  c.player?.actionAtItemEnd = .none
  context.coordinator.token=NotificationCenter.default.addObserver(forName:.AVPlayerItemDidPlayToEndTime,object:c.player?.currentItem,queue:.main){[weak c] _ in c?.player?.seek(to:.zero);c?.player?.play()}
  c.player?.play()
  return c
 }
 func updateUIViewController(_ c:AVPlayerViewController,context:Context){}
 class Coordinator {var token:NSObjectProtocol?;deinit{if let token{NotificationCenter.default.removeObserver(token)}}}
 func makeCoordinator()->Coordinator{Coordinator()}
 static func dismantleUIViewController(_ c:AVPlayerViewController,coordinator:Coordinator){c.player?.pause();try? AVAudioSession.sharedInstance().setActive(false,options:.notifyOthersOnDeactivation)}
}
