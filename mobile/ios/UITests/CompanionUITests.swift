import XCTest

final class CompanionUITests: XCTestCase {
 func testNativeCompanionAndSafari() throws {
  let app = XCUIApplication()
  app.launch()
  XCTAssertTrue(app.buttons["Abrir avatar flutuante"].waitForExistence(timeout: 25))
  XCTAssertTrue(app.buttons["Capturar em 8 segundos"].exists)
  XCTAssertTrue(app.buttons["lia-background-chat"].exists, "Entrada nativa para chat externo ausente")
  XCTAssertFalse(app.buttons["Encerrar acompanhamento"].exists)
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
   let close = control("Encerrar acompanhamento")
   for _ in 0..<3 {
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
   print("Safari R22 showed the compact chat, mic, options and message control.")
   close.tap()
   XCTAssertTrue(close.waitForNonExistence(timeout: 8))
  }
  app.activate()
  XCTAssertTrue(app.buttons["Abrir avatar flutuante"].waitForExistence(timeout: 15))
 }
}
