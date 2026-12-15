// Kjører appen i WebKit (samme motor som Safari på iPhone). swiftc test/webkit.swift -o /tmp/wk && /tmp/wk <url> <utmappe>
import WebKit; import AppKit
let a = CommandLine.arguments, app = NSApplication.shared; app.setActivationPolicy(.prohibited)
final class R: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
  let w: WKWebView, win: NSWindow
  override init() {
    let c = WKWebViewConfiguration(); c.websiteDataStore = .nonPersistent(); w = WKWebView(frame: NSRect(x: 0, y: 0, width: 393, height: 852), configuration: c)
    win = NSWindow(contentRect: NSRect(x: -3000, y: 0, width: 393, height: 852), styleMask: [.borderless], backing: .buffered, defer: false); win.contentView = w; super.init()
    c.userContentController.add(self, name: "log"); c.userContentController.addUserScript(WKUserScript(source: "addEventListener('error',e=>webkit.messageHandlers.log.postMessage('FEIL '+e.message+' '+e.filename+':'+e.lineno));addEventListener('unhandledrejection',e=>webkit.messageHandlers.log.postMessage('AVVIST '+(e.reason&&e.reason.stack||e.reason)))", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    w.setValue(false, forKey: "windowOcclusionDetectionEnabled"); win.orderBack(nil); w.navigationDelegate = self; w.load(URLRequest(url: URL(string: a[1])!))
  }
  func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage) { print("  ", m.body) }
  func webView(_ v: WKWebView, didFinish n: WKNavigation!) { Task { @MainActor in await run(); exit(0) } }
  @MainActor func js(_ s: String) async -> Any? { do { return try await w.callAsyncJavaScript(s, arguments: [:], in: nil, contentWorld: .page) } catch { print("   JS-feil:", (error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error); return nil } }
  @MainActor func shot(_ n: String) async { try? await Task.sleep(nanoseconds: 900_000_000); if let i = try? await w.takeSnapshot(configuration: nil), let t = i.tiffRepresentation, let b = NSBitmapImageRep(data: t) { try? b.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(a[2])/wk-\(n).png")) } }
  @MainActor func run() async {
    print(await js("await new Promise(r=>setTimeout(r,900)); document.head.append(Object.assign(document.createElement('style'),{textContent:'.demobar{display:none!important}'})); return navigator.userAgent+' | serif: '+getComputedStyle(document.querySelector('h1')).fontFamily.slice(0,20)") ?? "")
    print("synlighet:", await js("document.getElementById('view').classList.add('enter'); await new Promise(r=>setTimeout(r,600)); return document.visibilityState+', animasjoner: '+document.getAnimations().map(a=>a.animationName+' '+a.playState+' '+Math.round(a.currentTime)).join(', ')") ?? "")
    await shot("1"); let tab = "const tab=n=>[...document.querySelectorAll('#nav .tab')].find(x=>x.textContent===n).click(), wait=m=>new Promise(r=>setTimeout(r,m));"
    _ = await js(tab + "tab('Journal'); await wait(300); [...document.querySelectorAll('.seg button')].find(x=>x.textContent==='Himmel').click()"); await shot("2")
    _ = await js(tab + "tab('Innsikt')"); await shot("3"); _ = await js("[...document.querySelectorAll('.seg button')].find(x=>x.textContent==='Utvikling').click(); document.getElementById('view').scrollTo(0,520)"); await shot("4"); _ = await js(tab + "tab('Trening')"); await shot("5")
    _ = await js("document.querySelector('.rec').click(); const t=document.querySelector('.write'); t.value='Emma og jeg sto i en heis. Plutselig var vi på en båt, og jeg var livredd.'; t.dispatchEvent(new Event('input'))"); await shot("6")
    print("lagret i WebKit:", await js("await new Promise(r=>setTimeout(r,600)); const S=await import('./js/store.js'); const d=S.live().find(x=>x.text.startsWith('Emma og jeg sto i en heis. Plutselig var vi på en båt, og')); const db=await import('./js/db.js'); const r=await db.get('dreams',d.id); return r.text.length+' tegn, fokus: '+document.activeElement.className+', diktering: '+(window.webkitSpeechRecognition?'finnes':'finnes ikke')") ?? "nei")
    print("docx/regex i WebKit:", await js("const A=await import('./js/analyze.js'), I=await import('./js/importer.js'); const s=new Blob(['hei']).stream().pipeThrough(new CompressionStream('deflate-raw')); const b=await new Response(s.pipeThrough(new DecompressionStream('deflate-raw'))).text(); return b+' '+A.analyze('Plutselig var vi på en båt. Emma lo, og Emma gikk.',{}).cats.length+' '+I.parseText('12. mars 2024\\nEn\\n13.3.24\\nTo').items.length") ?? "nei")
  }
}
let r = R(); app.run()
