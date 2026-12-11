import ReplayKit
import CoreImage
import UIKit
final class SampleHandler: RPBroadcastSampleHandler {
 private let group="group.dev.liaai.mobile"
 private let context=CIContext()
 override func broadcastStarted(withSetupInfo setupInfo:[String:NSObject]?){clear()}
 override func broadcastFinished(){clear()}
 private func clear(){UserDefaults(suiteName:group)?.removeObject(forKey:"captureAt");if let folder=FileManager.default.containerURL(forSecurityApplicationGroupIdentifier:group){try? FileManager.default.removeItem(at:folder.appendingPathComponent("screen.jpg"))}}
 override func processSampleBuffer(_ sampleBuffer:CMSampleBuffer,with sampleBufferType:RPSampleBufferType){
  guard sampleBufferType == .video,let d=UserDefaults(suiteName:group),let folder=FileManager.default.containerURL(forSecurityApplicationGroupIdentifier:group) else{return}
  let at=d.double(forKey:"captureAt"),now=Date().timeIntervalSince1970
  guard at>0,now>=at else{return}
  d.removeObject(forKey:"captureAt")
  guard now-at<5,let buffer=CMSampleBufferGetImageBuffer(sampleBuffer) else{return}
  let original=CIImage(cvPixelBuffer:buffer),size=original.extent.size,scale=min(1,1440/max(size.width,size.height))
  let reduced=original.transformed(by:CGAffineTransform(scaleX:scale,y:scale))
  guard let cg=context.createCGImage(reduced,from:reduced.extent) else{return}
  let image=UIImage(cgImage:cg)
  for quality in [0.8,0.6,0.4] {
   if let bytes=image.jpegData(compressionQuality:quality),bytes.count<=285000{try? bytes.write(to:folder.appendingPathComponent("screen.jpg"),options:[.atomic,.completeFileProtection]);break}
  }
 }
}
