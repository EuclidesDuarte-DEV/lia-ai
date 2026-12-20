import AppIntents
import Foundation
import WebKit

struct AskLIAScreen: AppIntent {
 static var title: LocalizedStringResource = "Perguntar sobre a tela à LIA"
 static var description = IntentDescription("Envia uma captura da tela autorizada pelo ReplayKit à LIA, somente quando você faz uma pergunta. Evite dados privados.")
 static var authenticationPolicy: IntentAuthenticationPolicy { .requiresLocalDeviceAuthentication }
 static var openAppWhenRun = false
 @Parameter(title: "Pergunta") var question: String
 @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
  let answer = await ScreenQuestion.run(question)
  return .result(dialog: IntentDialog(stringLiteral: answer))
 }
}
struct TalkToLIA: AppIntent {
 static var title: LocalizedStringResource = "Conversar com a LIA"
 static var description = IntentDescription("Converse com a LIA sem compartilhar imagens da tela.")
 static var authenticationPolicy: IntentAuthenticationPolicy { .requiresLocalDeviceAuthentication }
 static var openAppWhenRun = false
 @Parameter(title: "Mensagem") var question: String
 @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
  let answer = await ScreenQuestion.run(question, visual: false)
  return .result(dialog: IntentDialog(stringLiteral: answer))
 }
}
struct LIAShortcuts: AppShortcutsProvider {
 static var appShortcuts: [AppShortcut] {
  AppShortcut(intent: AskLIAScreen(), phrases: ["Perguntar sobre a tela com \(.applicationName)", "Ver a tela com \(.applicationName)"], shortTitle: "Perguntar sobre a tela", systemImageName: "eye")
  AppShortcut(intent: TalkToLIA(), phrases: ["Conversar com \(.applicationName)", "Falar com \(.applicationName)"], shortTitle: "Conversar", systemImageName: "bubble.left.and.bubble.right")
 }
}

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
 func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping(URLRequest?)->Void){completionHandler(nil)}
}
@MainActor enum ScreenQuestion {
 static var busy=false
 static var voiceSession:UUID?
 static var voiceBroadcast:String?
 static func liveBroadcastID()->String? {
  guard let d=UserDefaults(suiteName:group),live(d),let id=d.string(forKey:"broadcastID"),UUID(uuidString:id) != nil else{return nil}
  return id
 }
 static func finishVoice(_ id:UUID){
  guard voiceSession==id else{return}
  if let segment=voiceBroadcast,let d=UserDefaults(suiteName:group),segment==d.string(forKey:"broadcastID"){
   d.set(true,forKey:"stopBroadcast")
   d.removeObject(forKey:"intentCapture")
  }
  voiceSession=nil;voiceBroadcast=nil
 }
 static let group="group.dev.liaai.mobile"
 static let origin="https://lia-ai.educamaisdigital.workers.dev"
 static func live(_ d:UserDefaults?)->Bool{guard let d,!d.bool(forKey:"stopBroadcast"),d.bool(forKey:"broadcastActive") else{return false};let age=Date().timeIntervalSince1970-d.double(forKey:"broadcastHeartbeat");return age>=0 && age<15}
 static func run(_ input:String, visual:Bool=true, notification:Bool=false, voice:UUID?=nil) async -> String {
  guard !busy else{return "Já estou respondendo a uma pergunta."}
  let question=input.trimmingCharacters(in:.whitespacesAndNewlines)
  guard !question.isEmpty,question.count<=2000 else{return "Informe uma pergunta de até 2.000 caracteres."}
  let consentKey=notification && !visual ? "liaNotificationChat" : "liaSiriScreenConsent"
  let thread=UserDefaults.standard.string(forKey:"liaActiveThread")
  let segment=visual ? liveBroadcastID() : nil
  func authorized()->Bool {
   guard !Task.isCancelled,thread==UserDefaults.standard.string(forKey:"liaActiveThread") else{return false}
   if visual && (segment==nil || segment != liveBroadcastID()){return false}
   if let voice {
    guard !notification,voiceSession==voice else{return false}
    return visual ? voiceBroadcast==segment : voiceBroadcast==nil
   }
   return UserDefaults.standard.bool(forKey:consentKey)
  }
  if visual && segment==nil{return "Inicie a transmissão ReplayKit na LIA primeiro."}
  guard !(notification && visual),authorized() else{return "Abra a LIA e autorize este modo de conversa."}
  busy=true
  defer{busy=false}
  let d=UserDefaults(suiteName:group)
  let id=UUID().uuidString
  let file=FileManager.default.containerURL(forSecurityApplicationGroupIdentifier:group)?.appendingPathComponent("intent-\(id).jpg")
  defer{if visual{d?.removeObject(forKey:"intentCapture");if let file{try? FileManager.default.removeItem(at:file)}}}
  var captured:Data?
  if visual {
   guard let d,let file,live(d) else{return "Inicie a transmissão ReplayKit na LIA primeiro."}
   guard let segment,authorized() else{return "Transmissão encerrada."}
   let delay:TimeInterval = voice==nil ? 2.0 : 0.2
   d.set(["id":id,"segment":segment,"at":Date().timeIntervalSince1970+delay],forKey:"intentCapture")
   for _ in 0..<32 {
    if !authorized() || !live(d){return "O compartilhamento foi interrompido."}
    if let bytes=try? Data(contentsOf:file),bytes.count<=285000,bytes.count>4{captured=bytes;break}
    try? await Task.sleep(nanoseconds:250_000_000)
   }
   guard captured != nil else{return "Não consegui receber a tela. Verifique se ReplayKit está ativo."}
  }
  let cookies=await withCheckedContinuation { (continuation:CheckedContinuation<[HTTPCookie],Never>) in
   WKWebsiteDataStore.default().httpCookieStore.getAllCookies{continuation.resume(returning:$0)}
  }
  guard let sessionCookie=cookies.first(where:{$0.name=="lia3_session" && $0.domain.trimmingCharacters(in:CharacterSet(charactersIn:"."))=="lia-ai.educamaisdigital.workers.dev" && ($0.expiresDate ?? Date.distantFuture)>Date()}) else{return "Entre na sua conta da LIA pelo aplicativo primeiro."}
  guard !Task.isCancelled,authorized(),!visual || live(d) else{return "Pedido interrompido."}
  let path=visual ? "/api/workspace/screen/ask" : "/api/chat"
  var request=URLRequest(url:URL(string:origin+path)!)
  if let thread,UUID(uuidString:thread) != nil {request.setValue(thread,forHTTPHeaderField:"x-lia-conversation")}
  request.httpMethod="POST";request.timeoutInterval=60
  request.setValue("application/json",forHTTPHeaderField:"Content-Type")
  request.setValue(origin,forHTTPHeaderField:"Origin")
  request.setValue("lia3_session="+sessionCookie.value,forHTTPHeaderField:"Cookie")
  let configuration=URLSessionConfiguration.ephemeral
  configuration.httpShouldSetCookies=false;configuration.httpCookieStorage=nil;configuration.urlCache=nil
  let session=URLSession(configuration:configuration,delegate:NoRedirect(),delegateQueue:nil)
  defer{session.invalidateAndCancel()}
  do {
   var body:[String:Any]=["message":question]
   if visual,let image=captured{body=["question":question,"frame":"data:image/jpeg;base64,"+image.base64EncodedString(),"confirm_screen":true]}
   request.httpBody=try JSONSerialization.data(withJSONObject:body)
   let (data,response)=try await session.data(for:request)
   guard let http=response as? HTTPURLResponse else{return "Não consegui consultar a LIA."}
   if http.statusCode==429{return "Limite de solicitações atingido."}
   guard http.statusCode==200,!Task.isCancelled,authorized(),!visual || live(d),data.count<=256000 else{return "Não consegui concluir a pergunta. Verifique a sessão."}
   if visual {
    guard let result=try JSONSerialization.jsonObject(with:data) as? [String:Any],result["screen_analyzed"] as? Bool==true,let answer=result["response"] as? String,!answer.isEmpty else{return "Não consegui analisar a tela."}
    return String(answer.prefix(3500))
   }
   for line in String(decoding:data,as:UTF8.self).split(separator:"\n").reversed(){
    guard let event=try? JSONSerialization.jsonObject(with:Data(line.utf8)) as? [String:Any] else{continue}
    if event["type"] as? String=="done",let answer=event["response"] as? String,!answer.isEmpty{return String(answer.prefix(3500))}
    if event["type"] as? String=="error"{return event["message"] as? String ?? "A LIA não respondeu."}
   }
   return "Não recebi uma resposta completa."
  }catch{return "Não consegui consultar a LIA. Verifique sua conexão."}
 }
}
