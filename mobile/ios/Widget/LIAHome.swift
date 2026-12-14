import SwiftUI
import WidgetKit
import UIKit

// Deliberately static. Never copy messages, account identifiers or captures to SpringBoard.
struct HomeEntry: TimelineEntry { let date: Date }
struct HomeProvider: TimelineProvider {
 func placeholder(in context: Context) -> HomeEntry { HomeEntry(date: Date()) }
 func getSnapshot(in context: Context, completion: @escaping (HomeEntry) -> Void) {
  completion(placeholder(in: context))
 }
 func getTimeline(in context: Context, completion: @escaping (Timeline<HomeEntry>) -> Void) {
  completion(Timeline(entries: [placeholder(in: context)], policy: .never))
 }
}

struct HomeCard: View {
 @Environment(\.widgetFamily) var family
 private var portrait: some View {
  GeometryReader { area in
   if let url = Bundle.main.url(forResource:"portrait",withExtension:"jpg"),
      let image = UIImage(contentsOfFile:url.path) {
    Image(uiImage:image).resizable().scaledToFill()
      .frame(width:area.size.width,height:area.size.height,alignment:.top).clipped()
   } else { Image(systemName:"message.fill").accessibilityLabel("LIA AI") }
  }
 }
 private var tint: Color { Color(red:0.23,green:0.13,blue:0.49) }
 @ViewBuilder var content: some View {
  if family == .systemMedium {
   HStack(spacing:12) {
    portrait.frame(maxWidth:122).clipShape(RoundedRectangle(cornerRadius:14))
    VStack(alignment:.leading,spacing:10) {
     Text("LIA AI").font(.headline)
     Link(destination:URL(string:"liaai://retomar")!) { Label("Conversar",systemImage:"bubble.left.fill") }
     Link(destination:URL(string:"liaai://avatar")!) { Label("Abrir avatar",systemImage:"pip.enter") }
    }.font(.subheadline.bold()).minimumScaleFactor(0.75)
    Spacer(minLength:0)
   }.foregroundStyle(.white)
  } else {
   ZStack(alignment:.bottom) {
    portrait
    Text("Conversar").bold().font(.subheadline).foregroundStyle(.white)
      .padding(6).frame(maxWidth:.infinity).background(.black.opacity(0.7))
   }.clipShape(RoundedRectangle(cornerRadius:14)).widgetURL(URL(string:"liaai://retomar"))
  }
 }
 @ViewBuilder var body: some View {
  if #available(iOS 17.0, *) { content.containerBackground(for:.widget) { tint } }
  else { content.padding(10).background(tint) }
 }
}
@main struct LIAHome: Widget {
 var body: some WidgetConfiguration {
  StaticConfiguration(kind:"dev.liaai.mobile.home",provider:HomeProvider()) { _ in HomeCard() }
   .configurationDisplayName("LIA AI")
   .description("Acesse a conversa ou abra o avatar. Nenhuma captura é iniciada.")
   .supportedFamilies([.systemSmall,.systemMedium])
 }
}
