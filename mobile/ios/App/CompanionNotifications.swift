import UIKit
import UserNotifications

// Local, opt-in text chat. No microphone, screen capture, or push credentials.
final class CompanionNotifications: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
 static let category = "lia.chat.category"
 static let reply = "lia.chat.reply"
 static let stop = "lia.chat.stop"
 static let identifier = "lia.chat.session"
 static let consentKey = "liaNotificationChat"

 @MainActor private static var generation=UUID()
 @MainActor static var hasPanel:Bool {PanelAccess.current() != nil}
 func application(_ application:UIApplication,didFinishLaunchingWithOptions launchOptions:[UIApplication.LaunchOptionsKey:Any]?=nil)->Bool {
  let center=UNUserNotificationCenter.current()
  center.delegate=self
  let reply=UNTextInputNotificationAction(identifier:Self.reply,title:"Conversar",options:[.authenticationRequired],textInputButtonTitle:"Enviar",textInputPlaceholder:"Digite ou use o ditado do iPhone")
  let stop=UNNotificationAction(identifier:Self.stop,title:"Encerrar chat",options:[.authenticationRequired,.destructive])
  center.setNotificationCategories([UNNotificationCategory(identifier:Self.category,actions:[reply,stop],intentIdentifiers:[],options:[])])
  return true
 }
 @MainActor static func enable(after delay:TimeInterval=0) async -> Bool {
  let center=UNUserNotificationCenter.current()
  let ticket=UUID()
  generation=ticket
  let thread=UserDefaults.standard.string(forKey:"liaActiveThread")
  do {
   guard try await center.requestAuthorization(options:[.alert,.sound]) else{return false}
   guard generation==ticket,!Task.isCancelled else{return false}
   PanelAccess.clear()
   // The user can go Home immediately after accepting the notification.
   // Give only the one-shot grant request a bounded background transition.
   let request=Task { @MainActor in await linkPanel(thread) }
   let grace=UIApplication.shared.beginBackgroundTask(withName:"LIA panel setup"){request.cancel()}
   defer{if grace != .invalid {UIApplication.shared.endBackgroundTask(grace)}}
   let entry=await withTaskCancellationHandler(operation:{await request.value},onCancel:{request.cancel()})
   guard generation==ticket,!Task.isCancelled,thread==UserDefaults.standard.string(forKey:"liaActiveThread") else{
    if let entry {try? await entry.revoke()}
    return false
   }
   var panelID:String?
   if let entry {
    do {try entry.save();panelID=entry.id}
    catch{Task{try? await entry.revoke()}}
   }
   UserDefaults.standard.set(true,forKey:consentKey)
   try await publish("Mantenha pressionado e toque em Conversar para enviar uma pergunta.",delay:delay,panel:panelID)
   return generation==ticket && !Task.isCancelled
  }catch{if generation==ticket{disable()};return false}
 }
 @MainActor static func disable(){
  generation=UUID();PanelAccess.clear()
  UserDefaults.standard.set(false,forKey:consentKey)
  let center=UNUserNotificationCenter.current()
  center.removePendingNotificationRequests(withIdentifiers:[identifier])
  center.removeDeliveredNotifications(withIdentifiers:[identifier])
 }
 @MainActor private static func publish(_ message:String,delay:TimeInterval=0,panel:String?=nil) async throws {
  guard UserDefaults.standard.bool(forKey:consentKey) else{return}
  let content=UNMutableNotificationContent()
  if let panel {content.userInfo=["panel":panel]}
  content.title="LIA AI"
  content.body=String(message.prefix(1200))
  content.categoryIdentifier=category
  content.sound = .default
  let center=UNUserNotificationCenter.current()
  center.removeDeliveredNotifications(withIdentifiers:[identifier])
  let trigger = delay > 0 ? UNTimeIntervalNotificationTrigger(timeInterval:delay,repeats:false) : nil
  try await center.add(UNNotificationRequest(identifier:identifier,content:content,trigger:trigger))
  if !UserDefaults.standard.bool(forKey:consentKey){disable()}
 }
 func userNotificationCenter(_ center:UNUserNotificationCenter,willPresent notification:UNNotification,withCompletionHandler completionHandler:@escaping(UNNotificationPresentationOptions)->Void){
  completionHandler(notification.request.content.categoryIdentifier==Self.category ? [.banner,.list,.sound] : [])
 }
 func userNotificationCenter(_ center:UNUserNotificationCenter,didReceive response:UNNotificationResponse,withCompletionHandler completionHandler:@escaping()->Void){
  guard response.notification.request.content.categoryIdentifier==Self.category else{completionHandler();return}
  let action=response.actionIdentifier
  let question=(response as? UNTextInputNotificationResponse)?.userText
  Task { @MainActor in
   defer{completionHandler()}
   if action==Self.stop {Self.disable();return}
   guard action==Self.reply,let question,UserDefaults.standard.bool(forKey:Self.consentKey) else{return}
   if let id=response.notification.request.content.userInfo["panel"] as? String {
    // The system may route the keyboard straight to the app. Still enforce
    // the grant bound to this banner and never fall back to a different chat.
    guard let access=PanelAccess.current(id) else{Self.disable();return}
    let result=try? await access.ask(question)
    guard PanelAccess.current(id) != nil else{return}
    try? await Self.publish(result ?? "Não recebi resposta. Verifique a conexão.",panel:id)
    return
   }
   // The OS may suspend this task. Never claim a response unless the request completed.
   var work:Task<Void,Never>?
   var background=UIBackgroundTaskIdentifier.invalid
   background=UIApplication.shared.beginBackgroundTask(withName:"LIA question"){work?.cancel()}
   defer{if background != .invalid {UIApplication.shared.endBackgroundTask(background)}}
   let task=Task { @MainActor in
    let answer=await ScreenQuestion.run(question,visual:false,notification:true)
    guard !Task.isCancelled,UserDefaults.standard.bool(forKey:Self.consentKey) else{return}
    try? await Self.publish(answer)
   }
   work=task
   await task.value
  }
 }
}
