import UIKit
import UserNotifications

// Local, opt-in text chat. No microphone, screen capture, or push credentials.
final class CompanionNotifications: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
 static let category = "lia.chat.category"
 static let reply = "lia.chat.reply"
 static let stop = "lia.chat.stop"
 static let identifier = "lia.chat.session"
 static let consentKey = "liaNotificationChat"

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
  do {
   guard try await center.requestAuthorization(options:[.alert,.sound]) else{return false}
   UserDefaults.standard.set(true,forKey:consentKey)
   guard !Task.isCancelled else{disable();return false}
   try await publish("Mantenha pressionado e toque em Conversar para enviar uma pergunta.",delay:delay)
   return true
  }catch{disable();return false}
 }
 @MainActor static func disable(){
  UserDefaults.standard.set(false,forKey:consentKey)
  let center=UNUserNotificationCenter.current()
  center.removePendingNotificationRequests(withIdentifiers:[identifier])
  center.removeDeliveredNotifications(withIdentifiers:[identifier])
 }
 @MainActor private static func publish(_ message:String,delay:TimeInterval=0) async throws {
  guard UserDefaults.standard.bool(forKey:consentKey) else{return}
  let content=UNMutableNotificationContent()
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
