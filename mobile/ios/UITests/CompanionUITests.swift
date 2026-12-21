import XCTest

final class CompanionUITests: XCTestCase {
 func testNativeCompanionAndSafari() throws {
  let app = XCUIApplication()
  app.launch()
  XCTAssertTrue(app.buttons["Abrir avatar flutuante"].waitForExistence(timeout: 25))
  XCTAssertTrue(app.buttons["Capturar em 8 segundos"].exists)
  XCTAssertTrue(app.buttons["lia-background-chat"].exists, "Entrada nativa para chat externo ausente")
  XCTAssertFalse(app.buttons["Encerrar acompanhamento"].exists)
  func recordNative(_ name: String) {
   let proof = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
   proof.name = "LIAQA-" + name
   proof.lifetime = .keepAlways
   add(proof)
  }
  app.buttons["Abrir avatar flutuante"].tap()
  let launch = app.buttons["Flutuar na Tela de Início"]
  if launch.waitForExistence(timeout: 4) {
   for _ in 0..<12 {
    if launch.isEnabled { launch.tap(); break }
    Thread.sleep(forTimeInterval: 0.5)
   }
  }
  print("AVKit confirmed PiP:", app.buttons["Recolher vídeo"].waitForExistence(timeout: 4))
  recordNative("nativeOpen")
  XCTAssertTrue(app.buttons["Falar em outros apps"].exists)
  XCTAssertTrue(app.buttons["Digitar por notificação"].exists)
  #if targetEnvironment(simulator)
  // The disclosure can be inspected without permitting simulator audio input.
  app.buttons["Falar em outros apps"].tap()
  let cancel=app.buttons["Cancelar"].firstMatch
  if cancel.waitForExistence(timeout: 5) {
   recordNative("voiceConsent")
   cancel.tap()
   XCTAssertFalse(app.buttons["Encerrar voz"].exists)
  }
  let systemUI=XCUIApplication(bundleIdentifier:"com.apple.springboard")
  app.buttons["Digitar por notificação"].tap()
  let allowNotice=systemUI.alerts.buttons["Allow"].firstMatch
  if allowNotice.waitForExistence(timeout:6) {allowNotice.tap()}
  #endif
  XCUIDevice.shared.press(.home)
  Thread.sleep(forTimeInterval: 3)
  recordNative("nativeHome")
  #if targetEnvironment(simulator)
  let banner=systemUI.descendants(matching:.any).matching(NSPredicate(format:"label CONTAINS[c] 'Mantenha pressionado'")).firstMatch
  if banner.waitForExistence(timeout:22) && banner.isHittable {
   recordNative("homeBanner")
   banner.press(forDuration:1)
   Thread.sleep(forTimeInterval:1)
   recordNative("expandedNotice")
   print("Expanded notification with LIA panel:",systemUI.staticTexts["lia-panel-title"].exists)
   let action=systemUI.descendants(matching:.any).matching(NSPredicate(format:"label == 'Conversar'")).firstMatch
   if action.waitForExistence(timeout:4) && action.isHittable {action.tap()}
   // Fresh iOS simulators can cover the editor with the QuickPath tutorial.
   // Only dismiss this specific tutorial in a disposable simulator.
   let tutorial=systemUI.descendants(matching:.any).matching(NSPredicate(format:"label CONTAINS[c] 'Speed up your typing'")).firstMatch
   let proceed=systemUI.buttons["Continue"].firstMatch
   if tutorial.waitForExistence(timeout:3) && proceed.exists && proceed.isHittable {
    proceed.tap()
    Thread.sleep(forTimeInterval:1)
   }
   recordNative("replyNotice")
   let field=systemUI.textFields.firstMatch
   let editor=systemUI.textViews.firstMatch
   let keyboard=systemUI.keyboards.firstMatch
   if keyboard.waitForExistence(timeout:6) {
    let input=field.exists ? field : editor
    if input.exists && input.isHittable {input.tap();input.typeText("20+11")}
    else if keyboard.isHittable {
     // A remote editor may expose only the focused keyboard to XCTest.
     systemUI.typeText("20+11")
    }
    recordNative("homeTyping")
    let send=systemUI.buttons.matching(NSPredicate(format:"label == 'Enviar' OR label == 'Send'")).firstMatch
    if send.waitForExistence(timeout:4) && send.isHittable && send.isEnabled {
     send.tap()
     let result=systemUI.staticTexts.matching(NSPredicate(format:"label == '31' OR label CONTAINS '= 31' OR label CONTAINS 'é 31'")).firstMatch
     let received=result.waitForExistence(timeout:24)
     print("Home notification answer received:",received)
     recordNative("homeReply")
    }
   }
   XCUIDevice.shared.press(.home)
  } else {print("No visible notification banner on this simulator")}
  #endif
  app.activate()
  let stop = app.buttons["Encerrar avatar"]
  XCTAssertTrue(stop.waitForExistence(timeout: 10))
  recordNative("nativeBack")
  stop.tap()
  XCTAssertTrue(app.buttons["Abrir avatar flutuante"].waitForExistence(timeout: 10))
  XCUIDevice.shared.press(.home)
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  safari.activate()
  defer { app.activate() }
  if #available(iOS 16.4, *) {
   let address = URL(string:"https://lia-ai.educamaisdigital.workers.dev/conversar")!
   XCUIDevice.shared.system.open(address)
   func control(_ title: String) -> XCUIElement {
    // WebKit exposes aria-pressed as an accessibility switch.
    safari.descendants(matching:.any).matching(NSPredicate(format:"label == %@",title)).firstMatch
   }
   func dismissSafariTip(){
    #if targetEnvironment(simulator)
    // First-launch Safari chrome can cover the web controls after the page has loaded.
    let tip=safari.popovers.containing(.other,identifier:"TipView").firstMatch
    let closeTip=tip.buttons["xmark.circle.fill"].firstMatch
    if tip.exists && closeTip.exists && closeTip.isHittable {
     closeTip.tap()
     _=tip.waitForNonExistence(timeout:4)
    }
    #endif
   }
   let start = control("Ativar acompanhamento")
   for step in 0..<8 {
    if start.waitForExistence(timeout: 5) { break }
    for label in ["Continue", "Not Now", "Done", "Start Using Safari", "Use Safari", "Close"] {
     let control = safari.buttons[label].firstMatch
     if control.exists && control.isHittable { control.tap(); break }
    }
    if step == 3 { XCUIDevice.shared.system.open(address) }
   }
   guard start.exists else {
    print("Safari UI",safari.debugDescription.suffix(18000))
    XCTFail("O Safari não exibiu o controle de acompanhamento em produção")
    return
   }
   func record(_ name: String) {
    let proof = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    proof.name = "LIAQA-" + name
    proof.lifetime = .keepAlways
    add(proof)
   }
   let close = safari.buttons["Encerrar acompanhamento"].firstMatch
   for _ in 0..<3 {
    dismissSafariTip()
    if close.exists { break }
    if start.isHittable { start.tap() }
    else { start.coordinate(withNormalizedOffset: CGVector(dx:0.5,dy:0.5)).tap() }
    if close.waitForExistence(timeout: 7) { break }
   }
   guard close.exists else {
    print("Safari companion UI",safari.debugDescription.suffix(18000))
    XCTFail("O chat compacto não apareceu após a ativação")
    return
   }
   XCTAssertTrue(control("Falar").exists)
   XCTAssertTrue(control("Opções").exists)
   XCTAssertTrue(control("Mensagem para a LIA").exists || safari.textViews["Fale ou digite…"].exists)
   print("Safari showed the compact chat, mic, options and message control.")
   let outside = control("Recolher vídeo")
   XCTAssertFalse(outside.exists, "Acompanhamento não deve abrir o vídeo do sistema sozinho.")
   record("safari")
   #if targetEnvironment(simulator)
   dismissSafariTip()
   let write = control("Escrever para a LIA")
   XCTAssertTrue(write.waitForExistence(timeout:8))
   if write.exists {
    write.tap()
    let keyboard=safari.keyboards.firstMatch
    XCTAssertTrue(keyboard.waitForExistence(timeout:8), "Toque no avatar deve abrir o teclado.")
    if keyboard.exists {
     safari.typeText("LIA 64")
     let editor=control("Mensagem para a LIA")
     let draft=NSPredicate(format:"value CONTAINS %@", "64")
     let edited=XCTNSPredicateExpectation(predicate:draft,object:editor)
     XCTAssertEqual(XCTWaiter.wait(for:[edited],timeout:5),.completed)
     for _ in 0..<6 {safari.typeText(XCUIKeyboardKey.delete.rawValue)}
    }
   }
   #endif
   XCUIDevice.shared.press(.home)
   Thread.sleep(forTimeInterval: 2)
   record("home")
   safari.activate()
   dismissSafariTip()
   XCTAssertTrue(close.waitForExistence(timeout: 15))
   record("returned")
   #if targetEnvironment(simulator)
   let browse=control("Navegar com chat")
   XCTAssertTrue(browse.waitForExistence(timeout:10))
   if browse.exists {
    browse.tap()
    let field=control("Endereço do site")
    if field.waitForExistence(timeout:6) && field.isHittable {
     field.tap()
     if safari.keyboards.firstMatch.waitForExistence(timeout:5) {
      field.typeText("example.org")
      let go=safari.webViews.buttons["Abrir"].firstMatch
      if go.waitForExistence(timeout:5) && go.isHittable {go.tap()}
      let tab=control("example.org")
      let visible=tab.waitForExistence(timeout:7)
      print("Safari site tab visible:",visible)
      record("siteDock")
      if visible {
       let text=control("Mensagem para a LIA")
       if text.exists && text.isHittable {
        text.tap()
        if safari.keyboards.firstMatch.waitForExistence(timeout:6) {
         text.typeText("Quanto e 41 mais 12?")
         record("siteTyping")
         let send=safari.webViews.buttons["Enviar"].firstMatch
         if send.exists && send.isHittable {
          send.tap()
          let reply=safari.webViews.staticTexts.matching(NSPredicate(format:"label CONTAINS '53'")).firstMatch
          print("Safari site answer:",reply.waitForExistence(timeout:28))
          record("siteReply")
         }
        }
       }
      }
     }
    }
   }
   #endif
   close.tap()
   let closed = close.waitForNonExistence(timeout: 12)
   record("closed")
   XCTAssertTrue(closed, "The compact chat should be gone after the close gesture")
   XCTAssertTrue(start.waitForExistence(timeout: 10), "The page must return to the idle state")
   XCTAssertFalse(outside.exists)
  }
  app.activate()
  XCTAssertTrue(app.buttons["Abrir avatar flutuante"].waitForExistence(timeout: 15))
  #if targetEnvironment(simulator)
  // Only the disposable simulator may be rearranged. Never automate a user's Home.
  XCUIDevice.shared.press(.home)
  Thread.sleep(forTimeInterval: 2)
  let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let icon = board.icons.matching(NSPredicate(format:"label ==[c] %@ OR label ==[c] %@", "LIA AI", "LIA AI Mobile")).firstMatch
  guard icon.waitForExistence(timeout: 8), icon.isHittable else {
   print("Widget test: LIA icon not on the current SpringBoard page")
   recordNative("widgetHome")
   app.activate()
   return
  }
  icon.press(forDuration: 1.1)
  Thread.sleep(forTimeInterval: 2)
  recordNative("widgetHomeMenu")
  let entries = board.descendants(matching: .any)
  func sizeItem(_ size: String) -> XCUIElement {
   entries.matching(NSPredicate(format: "(label CONTAINS[c] %@ AND label CONTAINS[c] 'widget') OR label ==[c] %@ OR (identifier CONTAINS[c] %@ AND identifier CONTAINS[c] 'widget')",size,size,size)).firstMatch
  }
  let medium = sizeItem("Medium"), small = sizeItem("Small")
  if medium.exists && medium.isHittable {
   medium.tap()
  } else if small.exists && small.isHittable {
   small.tap()
  } else {
   // Some iOS versions expose this control as the second segment in an
   // unlabeled size chooser. Only touch it inside an identified size picker.
   let chooser = board.segmentedControls.firstMatch
   if chooser.exists && chooser.buttons.count >= 3 && chooser.buttons.count <= 4 {
    chooser.buttons.element(boundBy:1).tap()
   } else {
    print("Widget test: size selector unavailable", board.debugDescription.suffix(4500))
    XCUIDevice.shared.press(.home)
   }
  }
  Thread.sleep(forTimeInterval: 6)
  if board.buttons["Done"].exists && board.buttons["Done"].isHittable {
   board.buttons["Done"].tap()
   Thread.sleep(forTimeInterval: 2)
  }
  recordNative("widgetHome")
  let chat = entries.matching(NSPredicate(format:"label CONTAINS[c] 'Conversar'")).firstMatch
  let avatarLink = entries.matching(NSPredicate(format:"label CONTAINS[c] 'Abrir avatar'")).firstMatch
  print("Widget controls on Home:",chat.exists,avatarLink.exists)
  if avatarLink.exists && avatarLink.isHittable {
   avatarLink.tap()
   XCTAssertTrue(app.buttons["Encerrar avatar"].waitForExistence(timeout: 18))
   XCTAssertFalse(app.buttons["Encerrar acompanhamento"].exists)
   app.buttons["Encerrar avatar"].tap()
  } else if chat.exists && chat.isHittable {
   chat.tap()
   XCTAssertTrue(app.buttons["Abrir avatar flutuante"].waitForExistence(timeout: 18))
   XCTAssertFalse(app.buttons["Encerrar acompanhamento"].exists)
  }
  app.activate()
  #endif
 }
}
