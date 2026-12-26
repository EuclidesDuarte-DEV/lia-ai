import ReplayKit
import CoreImage
import UIKit
final class SampleHandler: RPBroadcastSampleHandler {
 private let group="group.dev.liaai.mobile"
 private let context=CIContext()
 private var lastIntentCheck:TimeInterval=0
 private var lastHeartbeat:TimeInterval=0
 private func beginSegment(){
  guard let d=UserDefaults(suiteName:group),!d.bool(forKey:"stopBroadcast") else{return}
  clear()
  d.set(UUID().uuidString,forKey:"broadcastID")
  d.set(Date().timeIntervalSince1970,forKey:"broadcastHeartbeat")
  d.set(true,forKey:"broadcastActive")
 }
 private func endSegment(){
  let d=UserDefaults(suiteName:group)
  d?.set(false,forKey:"broadcastActive")
  d?.removeObject(forKey:"broadcastID")
  d?.removeObject(forKey:"broadcastHeartbeat")
  clear()
 }
 override func broadcastStarted(withSetupInfo setupInfo:[String:NSObject]?){
  UserDefaults(suiteName:group)?.set(false,forKey:"stopBroadcast")
  beginSegment();watchForStop()
 }
 override func broadcastFinished(){stopTimer?.cancel();stopTimer=nil;endSegment()}
 private var stopTimer:DispatchSourceTimer?
 private func watchForStop(){
  stopTimer?.cancel()
  let timer=DispatchSource.makeTimerSource(queue:.main)
  timer.schedule(deadline:.now(), repeating:.milliseconds(300))
  timer.setEventHandler { [weak self] in
   guard let self,let d=UserDefaults(suiteName:self.group),d.bool(forKey:"stopBroadcast") else{return}
   self.stopTimer?.cancel();self.stopTimer=nil;self.endSegment()
   self.finishBroadcastWithError(NSError(domain:"dev.liaai.mobile",code:1,userInfo:[NSLocalizedDescriptionKey:"Acompanhamento encerrado na LIA."]))
  }
  stopTimer=timer;timer.resume()
 }
 override func broadcastPaused(){endSegment()}
 override func broadcastResumed(){beginSegment()}
 private func clear(){UserDefaults(suiteName:group)?.removeObject(forKey:"intentCapture");UserDefaults(suiteName:group)?.removeObject(forKey:"captureAt");if let folder=FileManager.default.containerURL(forSecurityApplicationGroupIdentifier:group){try? FileManager.default.removeItem(at:folder.appendingPathComponent("screen.jpg"))}}
 override func processSampleBuffer(_ sampleBuffer:CMSampleBuffer,with sampleBufferType:RPSampleBufferType){
  guard sampleBufferType == .video,let d=UserDefaults(suiteName:group),let folder=FileManager.default.containerURL(forSecurityApplicationGroupIdentifier:group) else{return}
  guard !d.bool(forKey:"stopBroadcast"),d.bool(forKey:"broadcastActive") else{return}
  let now=Date().timeIntervalSince1970
  if now-lastHeartbeat>=1 {lastHeartbeat=now;d.set(now,forKey:"broadcastHeartbeat")}
  guard now-lastIntentCheck>=0.15 else{return};lastIntentCheck=now
  guard let segment=d.string(forKey:"broadcastID") else{return}
  var fileName="screen.jpg"
  if let request=d.dictionary(forKey:"intentCapture"),let raw=request["id"] as? String,let id=UUID(uuidString:raw),let at=request["at"] as? Double,now>=at {
   d.removeObject(forKey:"intentCapture");guard now-at<5,request["segment"] as? String==segment else{return};fileName="intent-\(id.uuidString).jpg"
  }else{
   let at=d.double(forKey:"captureAt");guard at>0,now>=at else{return}
   d.removeObject(forKey:"captureAt");guard now-at<5 else{return}
  }
  guard let buffer=CMSampleBufferGetImageBuffer(sampleBuffer) else{return}
  let orientation=(CMGetAttachment(sampleBuffer,key:RPVideoSampleOrientationKey as CFString,attachmentModeOut:nil) as? NSNumber)?.int32Value ?? 1
  let original=CIImage(cvPixelBuffer:buffer).oriented(forExifOrientation:orientation),size=original.extent.size,scale=min(1,1440/max(size.width,size.height))
  let reduced=original.transformed(by:CGAffineTransform(scaleX:scale,y:scale))
  guard let cg=context.createCGImage(reduced,from:reduced.extent) else{return}
  let image=UIImage(cgImage:cg)
  for quality in [0.8,0.6,0.4] {
   if let bytes=image.jpegData(compressionQuality:quality),bytes.count<=285000{
    guard !d.bool(forKey:"stopBroadcast"),segment==d.string(forKey:"broadcastID") else{return}
    let url=folder.appendingPathComponent(fileName)
    try? bytes.write(to:url,options:[.atomic,.completeFileProtection])
    if d.bool(forKey:"stopBroadcast") || segment != d.string(forKey:"broadcastID") {try? FileManager.default.removeItem(at:url)}
    break
   }
  }
 }
}
