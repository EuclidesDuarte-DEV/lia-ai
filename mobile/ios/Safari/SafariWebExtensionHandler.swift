import SafariServices
final class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
 func beginRequest(with context: NSExtensionContext) {
  // No native messaging interface or secrets exposed to webpages.
  let response = NSExtensionItem()
  response.userInfo = [SFExtensionMessageKey: ["ok": false]]
  context.completeRequest(returningItems: [response], completionHandler: nil)
 }
}
