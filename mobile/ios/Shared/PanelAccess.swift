import Foundation

// The notification only receives a random correlation ID. The protected
// capability is scoped to one thread and cannot be used for screen requests.
struct PanelAccess: Codable {
 let id: String
 let token: String
 let expires: TimeInterval
 static let endpoint = URL(string:"https://lia-ai.educamaisdigital.workers.dev/api/companion/panel")!
 private static var path:URL? {
  FileManager.default.containerURL(forSecurityApplicationGroupIdentifier:"group.dev.liaai.mobile")?
   .appendingPathComponent("Library/Caches/lia-text-session.json")
 }
 static func current(_ id:String?=nil) -> PanelAccess? {
  guard let file=path,let data=try? Data(contentsOf:file),
        let entry=try? JSONDecoder().decode(PanelAccess.self,from:data),
        (id==nil || entry.id==id),entry.expires>Date().timeIntervalSince1970 else{return nil}
  return entry
 }
 func save() throws {
  guard let file=Self.path else{throw URLError(.noPermissionsToReadFile)}
  try FileManager.default.createDirectory(at:file.deletingLastPathComponent(),withIntermediateDirectories:true)
  try JSONEncoder().encode(self).write(to:file,options:[.atomic,.completeFileProtection])
 }
 static func clear(){
  let old=current()
  if let file=path {try? FileManager.default.removeItem(at:file)}
  if let old {Task{try? await old.revoke()}}
 }
 private func request(_ method:String) ->URLRequest {
  var request=URLRequest(url:Self.endpoint)
  request.httpMethod=method
  request.timeoutInterval=25
  request.setValue("Bearer "+token,forHTTPHeaderField:"Authorization")
  request.setValue("application/json",forHTTPHeaderField:"Content-Type")
  return request
 }
 func revoke() async throws {_ = try await Self.run(request("DELETE"))}
 func ask(_ text:String) async throws ->String{
  guard Self.current(id) != nil else{throw URLError(.userAuthenticationRequired)}
  var q=request("POST")
  q.httpBody=try JSONSerialization.data(withJSONObject:["question":text])
  let result=try await Self.run(q)
  guard let reply=result["response"] as? String,!reply.isEmpty else{throw URLError(.badServerResponse)}
  return String(reply.prefix(4000))
 }
 static func run(_ request:URLRequest) async throws ->[String:Any] {
  let config=URLSessionConfiguration.ephemeral
  config.httpShouldSetCookies=false
  config.httpCookieStorage=nil
  config.urlCache=nil
  let session=URLSession(configuration:config,delegate:PanelRedirectGuard(),delegateQueue:nil)
  defer{session.invalidateAndCancel()}
  let (data,response)=try await session.data(for:request)
  guard let http=response as? HTTPURLResponse, data.count<=256000 else{throw URLError(.badServerResponse)}
  if http.statusCode==403 {throw URLError(.userAuthenticationRequired)}
  if http.statusCode==429 {throw URLError(.resourceUnavailable)}
  guard http.statusCode==200,let obj=try JSONSerialization.jsonObject(with:data) as? [String:Any] else{throw URLError(.badServerResponse)}
  return obj
 }
}
private final class PanelRedirectGuard:NSObject,URLSessionTaskDelegate {
 func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping(URLRequest?)->Void){completionHandler(nil)}
}
