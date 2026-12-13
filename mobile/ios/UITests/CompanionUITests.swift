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
   let start = safari.descendants(matching:.any).matching(NSPredicate(format: "label == %@", "Ativar acompanhamento")).firstMatch
   for step in 0..<8 {
    if start.waitForExistence(timeout: 5) { break }
    for label in ["Continue", "Not Now", "Done", "Start Using Safari", "Use Safari", "Close"] {
     let control = safari.buttons[label].firstMatch
     if control.exists && control.isHittable { control.tap(); break }
    }
    if step == 3 { XCUIDevice.shared.system.open(address) }
   }
   guard start.exists else {
    print("Safari UI",safari.debugDescription.prefix(9500))
    XCTFail("O Safari não exibiu o controle de acompanhamento em produção")
    return
   }
   start.tap()
   let close=safari.buttons["Encerrar acompanhamento"].firstMatch
   guard close.waitForExistence(timeout: 15) else {
    print("Safari companion UI",safari.debugDescription.prefix(9500))
    XCTFail("O chat compacto não apareceu após a ativação")
    return
   }
   XCTAssertTrue(safari.buttons["Falar"].exists)
   XCTAssertTrue(safari.buttons["Opções"].exists)
   XCTAssertTrue(safari.textViews["Mensagem para a LIA"].exists || safari.textFields["Mensagem para a LIA"].exists)
   close.tap()
   XCTAssertTrue(close.waitForNonExistence(timeout: 8))
  }
  app.activate()
  XCTAssertTrue(app.buttons["Abrir avatar flutuante"].waitForExistence(timeout: 15))
 }
}
