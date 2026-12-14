import Foundation
import WebKit

extension CompanionNotifications {
 @MainActor static func linkPanel(_ thread:String?) async ->PanelAccess? {
  var request=URLRequest(url:PanelAccess.endpoint.appendingPathComponent("link"))
  let cookies=await withCheckedContinuation { (continuation:CheckedContinuation<[HTTPCookie],Never>) in
   WKWebsiteDataStore.default().httpCookieStore.getAllCookies{continuation.resume(returning:$0)}
  }
  guard let cookie=cookies.first(where:{$0.name=="lia3_session" && $0.domain=="lia-ai.educamaisdigital.workers.dev"}),
        !Task.isCancelled else{return nil}
  request.httpMethod="POST"
  request.httpBody=Data("{}".utf8)
  request.timeoutInterval=12
  request.setValue("application/json",forHTTPHeaderField:"Content-Type")
  request.setValue(ScreenQuestion.origin,forHTTPHeaderField:"Origin")
  request.setValue("lia3_session="+cookie.value,forHTTPHeaderField:"Cookie")
  if let thread,UUID(uuidString:thread) != nil {request.setValue(thread,forHTTPHeaderField:"x-lia-conversation")}
  guard let grant=try? await PanelAccess.run(request),
        let key=grant["token"] as? String,key.range(of:"^[0-9a-f]{64}$",options:.regularExpression) != nil,
        let expires=grant["expires_at"] as? NSNumber else{return nil}
  return PanelAccess(id:UUID().uuidString,token:key,expires:expires.doubleValue)
 }
}
