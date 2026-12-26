import Foundation

enum VoiceCommand: Equatable {
 case ignore, stop, ask(String)
 static func parse(_ text:String)->VoiceCommand {
  let words=text.split(whereSeparator:{$0.isWhitespace || $0.isPunctuation})
  guard let first=words.first,first.lowercased()=="lia" else{return .ignore}
  let content=String(text[first.endIndex...]).trimmingCharacters(in:CharacterSet.whitespacesAndNewlines.union(.punctuationCharacters))
  let key=content.lowercased()
  if ["encerrar","desligar","parar","encerrar conversa","parar de ouvir"].contains(key){return .stop}
  return content.isEmpty || content.count>2000 ? .ignore : .ask(content)
 }
}
