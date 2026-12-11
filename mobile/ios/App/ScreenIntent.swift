import AppIntents
import Foundation
import WebKit

struct AskLIAScreen: AppIntent {
 static var title: LocalizedStringResource = "Perguntar sobre a tela à LIA"
 static var description = IntentDescription("Envia uma captura da tela autorizada pelo ReplayKit à LIA, somente quando você faz uma pergunta. Evite dados privados.")
 static var openAppWhenRun = false
 @Parameter(title: "Pergunta") var question: String
 @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
  let answer = await ScreenQuestion.run(question)
  return .result(dialog: IntentDialog(stringLiteral: answer))
 }
}
struct LIAShortcuts: AppShortcutsProvider {
 static var appShortcuts: [AppShortcut] {
  AppShortcut(intent: AskLIAScreen(), phrases: ["Perguntar sobre a tela com \(.applicationName)"], shortTitle: "Perguntar sobre a tela", systemImageName: "eye")
 }
}

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
 func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping(URLRequest?)->Void){completionHandler(nil)}
}
@MainActor private enum ScreenQuestion {
 static var busy=false
 static let group="group.dev.liaai.mobile"
 static let origin="https://lia-ai.educamaisdigital.workers.dev"
 static func run(_ input:String) async -> String {
  guard !busy else{return "Já estou analisando uma pergunta."}
  let question=input.trimmingCharacters(in:.whitespacesAndNewlines)
  guard !question.isEmpty,question.count<=2000 else{return "Informe uma pergunta de até 2.000 caracteres."}
  guard UserDefaults.standard.bool(forKey:"liaSiriScreenConsent") else{return "Abra a LIA e autorize perguntas sobre a tela por Siri."}
  guard let d=UserDefaults(suiteName:group),d.bool(forKey:"broadcastActive"),let folder=FileManager.default.containerURL(forSecurityApplicationGroupIdentifier:group) else{return "Inicie a transmissão ReplayKit na LIA e tente novamente."}
  busy=true
  let id=UUID().uuidString,file=folder.appendingPathComponent("intent-\(id).jpg")
  defer {busy=false;d.removeObject(forKey:"intentCapture");try? FileManager.default.removeItem(at:file)}
  // Only a single requested frame; the broadcast extension does not upload anything.
  d.set(["id":id,"at":Date().timeIntervalSince1970+2.0],forKey:"intentCapture")
  var captured:Data?
  for _ in 0..<32 {
   if Task.isCancelled || !d.bool(forKey:"broadcastActive") {return "O compartilhamento foi interrompido."}
   if let bytes=try? Data(contentsOf:file),bytes.count<=285000,bytes.count>4{captured=bytes;break}
   try? await Task.sleep(nanoseconds:250_000_000)
  }
  guard let image=captured else{return "Não consegui receber a tela. Verifique se ReplayKit está ativo."}
  guard d.bool(forKey:"broadcastActive"),!Task.isCancelled else{return "Compartilhamento interrompido."}
  let cookies=await withCheckedContinuation { (continuation:CheckedContinuation<[HTTPCookie],Never>) in
   WKWebsiteDataStore.default().httpCookieStore.getAllCookies{continuation.resume(returning:$0)}
  }
  guard let sessionCookie=cookies.first(where:{$0.name=="lia3_session" && $0.domain.trimmingCharacters(in:CharacterSet(charactersIn:"."))=="lia-ai.educamaisdigital.workers.dev" && ($0.expiresDate ?? Date.distantFuture)>Date()}) else{return "Entre na sua conta da LIA pelo aplicativo primeiro."}
  guard d.bool(forKey:"broadcastActive"),!Task.isCancelled else{return "Compartilhamento interrompido."}
  var request=URLRequest(url:URL(string:origin+"/api/workspace/screen/ask")!)
  request.httpMethod="POST";request.timeoutInterval=45
  request.setValue("application/json",forHTTPHeaderField:"Content-Type")
  request.setValue(origin,forHTTPHeaderField:"Origin")
  request.setValue("lia3_session="+sessionCookie.value,forHTTPHeaderField:"Cookie")
  let frame="data:image/jpeg;base64,"+image.base64EncodedString()
  let configuration=URLSessionConfiguration.ephemeral
  configuration.httpShouldSetCookies=false;configuration.httpCookieStorage=nil;configuration.urlCache=nil
  let session=URLSession(configuration:configuration,delegate:NoRedirect(),delegateQueue:nil)
  defer{session.invalidateAndCancel()}
  do {
   request.httpBody=try JSONSerialization.data(withJSONObject:["question":question,"frame":frame,"confirm_screen":true])
   let (data,response)=try await session.data(for:request)
   guard let http=response as? HTTPURLResponse else{return "Não consegui consultar a LIA."}
   if http.statusCode==429{return "Limite de análise visual atingido."}
   guard http.statusCode==200,d.bool(forKey:"broadcastActive"),!Task.isCancelled,let result=try JSONSerialization.jsonObject(with:data) as? [String:Any],result["screen_analyzed"] as? Bool==true,let answer=result["response"] as? String else{return "Não consegui analisar a tela. Verifique a sessão."}
   return String(answer.prefix(3500))
  }catch{return "Não consegui consultar a LIA. Verifique sua conexão."}
 }
}
