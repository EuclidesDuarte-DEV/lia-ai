import XCTest

final class CompanionUITests: XCTestCase {
 func testNativeCompanionAndSafari() throws {
  let app = XCUIApplication()
  app.launch()
  XCTAssertTrue(app.buttons["Abrir avatar flutuante"].waitForExistence(timeout: 25))
  XCTAssertTrue(app.buttons["Capturar em 8 segundos"].exists)
  XCTAssertFalse(app.buttons["Encerrar acompanhamento"].exists)

  XCUIDevice.shared.press(.home)
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  safari.activate()
  // The job opened the production URL before starting this test.
  let start = safari.webViews.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", "Ativar acompanhamento")).firstMatch
  for _ in 0..<4 {
   if start.waitForExistence(timeout: 8) { break }
   for label in ["Continue", "Not Now", "Done"] {
    let control = safari.buttons[label].firstMatch
    if control.exists && control.isHittable { control.tap(); break }
   }
  }
  XCTAssertTrue(start.exists, "O Safari não exibiu o controle de acompanhamento em produção")
  app.activate()
  XCTAssertTrue(app.buttons["Abrir avatar flutuante"].waitForExistence(timeout: 15))
 }
}
