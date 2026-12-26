import UIKit
import UserNotifications
import UserNotificationsUI

// The system hosts this expanded panel. Keyboard and dictation always belong
// to UNTextInputNotificationAction, never to the PiP video or to a fake field.
final class PanelController:UIViewController,UNNotificationContentExtension {
 private let status=UILabel()
 private let log=UIStackView()
 private let scroll=UIScrollView()
 private var entryID:String?
 private var pending:Task<Void,Never>?
 private let purple=UIColor(red:0.37,green:0.22,blue:0.77,alpha:1)
 override func viewDidLoad(){
  super.viewDidLoad()
  preferredContentSize=CGSize(width:360,height:275)
  let avatar=UIImageView(image:UIImage(named:"lia-panel.jpg"))
  avatar.contentMode = .scaleAspectFill
  avatar.clipsToBounds=true
  avatar.layer.cornerRadius=24
  avatar.widthAnchor.constraint(equalToConstant:48).isActive=true
  avatar.heightAnchor.constraint(equalToConstant:48).isActive=true
  let title=UILabel()
  title.text="LIA AI"
  title.font = .preferredFont(forTextStyle:.headline)
  title.accessibilityIdentifier="lia-panel-title"
  status.font = .preferredFont(forTextStyle:.footnote)
  status.textColor = .secondaryLabel
  status.numberOfLines=2
  let headings=UIStackView(arrangedSubviews:[title,status])
  headings.axis = .vertical
  let header=UIStackView(arrangedSubviews:[avatar,headings])
  header.alignment = .center
  header.spacing=12
  log.axis = .vertical
  log.spacing=8
  log.translatesAutoresizingMaskIntoConstraints=false
  scroll.addSubview(log)
  scroll.alwaysBounceVertical=true
  let stack=UIStackView(arrangedSubviews:[header,scroll])
  stack.axis = .vertical
  stack.spacing=12
  stack.translatesAutoresizingMaskIntoConstraints=false
  view.addSubview(stack)
  NSLayoutConstraint.activate([
   stack.topAnchor.constraint(equalTo:view.topAnchor,constant:12),
   stack.leadingAnchor.constraint(equalTo:view.leadingAnchor,constant:14),
   stack.trailingAnchor.constraint(equalTo:view.trailingAnchor,constant:-14),
   stack.bottomAnchor.constraint(equalTo:view.bottomAnchor,constant:-8),
   log.leadingAnchor.constraint(equalTo:scroll.contentLayoutGuide.leadingAnchor),
   log.trailingAnchor.constraint(equalTo:scroll.contentLayoutGuide.trailingAnchor),
   log.topAnchor.constraint(equalTo:scroll.contentLayoutGuide.topAnchor),
   log.bottomAnchor.constraint(equalTo:scroll.contentLayoutGuide.bottomAnchor),
   log.widthAnchor.constraint(equalTo:scroll.frameLayoutGuide.widthAnchor)
  ])
 }
 private func line(_ text:String,mine:Bool=false){
  let card=UIView()
  let label=UILabel()
  label.numberOfLines=0
  label.font = .preferredFont(forTextStyle:.body)
  label.adjustsFontForContentSizeCategory=true
  label.text=text
  label.textColor=mine ? .white : .label
  card.backgroundColor=mine ? purple : .secondarySystemBackground
  card.layer.cornerRadius=14
  label.translatesAutoresizingMaskIntoConstraints=false
  card.addSubview(label)
  NSLayoutConstraint.activate([
   label.leadingAnchor.constraint(equalTo:card.leadingAnchor,constant:12),
   label.trailingAnchor.constraint(equalTo:card.trailingAnchor,constant:-12),
   label.topAnchor.constraint(equalTo:card.topAnchor,constant:9),
   label.bottomAnchor.constraint(equalTo:card.bottomAnchor,constant:-9)
  ])
  if log.arrangedSubviews.count>=10 {log.arrangedSubviews.first?.removeFromSuperview()}
  log.addArrangedSubview(card)
  view.layoutIfNeeded()
  scroll.scrollRectToVisible(CGRect(x:0,y:card.frame.minY,width:1,height:min(card.frame.height,scroll.bounds.height)),animated:false)
 }
 func didReceive(_ notification:UNNotification){
  loadViewIfNeeded()
  let content=notification.request.content
  let id=content.userInfo["panel"] as? String
  if id != nil && id==entryID{return}
  clear()
  entryID=id
  status.text = id==nil ? "Resposta por notificação" : "Conversa por texto · Sem captura"
  line(content.body.hasPrefix("Mantenha pressionado") ? "Toque em Conversar para digitar ou ditar sua pergunta." : content.body)
 }
 func didReceive(_ response:UNNotificationResponse,completionHandler completion:@escaping(UNNotificationContentExtensionResponseOption)->Void){
  guard response.actionIdentifier=="lia.chat.reply",let input=response as? UNTextInputNotificationResponse,
        let id=response.notification.request.content.userInfo["panel"] as? String else{
   completion(.dismissAndForwardAction);return
  }
  guard id==entryID,let access=PanelAccess.current(id) else{
   status.text="Painel expirado ou bloqueado. Reative na LIA."
   completion(.doNotDismiss);return
  }
  let text=input.userText.trimmingCharacters(in:.whitespacesAndNewlines)
  guard pending==nil else{status.text="Aguarde a resposta antes de enviar outra pergunta.";completion(.doNotDismiss);return}
  guard !text.isEmpty,text.utf16.count<=2000 else{status.text="Digite entre 1 e 2.000 caracteres.";completion(.doNotDismiss);return}
  line(text,mine:true)
  status.text="LIA está pensando…"
  completion(.doNotDismiss)
  pending=Task { @MainActor [weak self] in
   let answer:String
   do {answer=try await access.ask(text)}
   catch let error as URLError where error.code == .userAuthenticationRequired {answer="Sessão encerrada. Abra o painel novamente na LIA."}
   catch let error as URLError where error.code == .resourceUnavailable {answer="Limite atingido. Aguarde antes de tentar de novo."}
   catch {answer="Não recebi a resposta. Confira sua conexão e o histórico antes de reenviar."}
   guard !Task.isCancelled,let self,self.entryID==id else{return}
   self.pending=nil
   guard PanelAccess.current(id) != nil else{self.clear();self.status.text="Painel encerrado.";return}
   self.line(answer)
   self.status.text="Toque em Conversar para continuar"
  }
 }
 private func clear(){
  pending?.cancel();pending=nil;entryID=nil
  for item in log.arrangedSubviews {item.removeFromSuperview()}
 }
 override func viewDidDisappear(_ animated:Bool){
  super.viewDidDisappear(animated)
  clear()
 }
}
