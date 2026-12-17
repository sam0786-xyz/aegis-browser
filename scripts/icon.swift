// Render the Aegis development icon from its vector geometry using AppKit.
// Run from the workspace root with xcrun swift scripts/icon.swift.
import AppKit

let base = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
  .appendingPathComponent(".local/art")
let catalog = base.appendingPathComponent("Aegis.xcassets/AppIcon.appiconset")
let iconset = base.appendingPathComponent("Aegis.iconset")
for dir in [catalog, iconset] {
  try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
}

func color(_ rgb: Int) -> NSColor {
  NSColor(srgbRed: CGFloat(rgb >> 16) / 255,
          green: CGFloat((rgb >> 8) & 255) / 255,
          blue: CGFloat(rgb & 255) / 255, alpha: 1)
}

func draw(_ size: Int) -> Data {
  let image = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size,
    bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
    colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState()
  let ctx = NSGraphicsContext(bitmapImageRep: image)!
  NSGraphicsContext.current = ctx
  let s = CGFloat(size) / 1024
  ctx.cgContext.scaleBy(x: s, y: s)
  let tile = NSBezierPath(roundedRect: NSRect(x: 100, y: 100, width: 824, height: 824),
                          xRadius: 190, yRadius: 190)
  NSGraphicsContext.saveGraphicsState()
  let shadow = NSShadow()
  shadow.shadowColor = NSColor.black.withAlphaComponent(0.26)
  shadow.shadowOffset = NSSize(width: 0, height: -15)
  shadow.shadowBlurRadius = 21
  shadow.set()
  color(0x061F34).setFill()
  tile.fill()
  NSGraphicsContext.restoreGraphicsState()
  NSGradient(colors: [color(0x071627),color(0x103652),color(0x106A78)])!.draw(in:tile,angle:65)
  tile.addClip()
  NSColor.white.withAlphaComponent(0.18).setStroke()
  tile.lineWidth = 6
  tile.stroke()
  // Two folded planes form an open letter A and the point of a shield.
  func facet(_ points: [(Int,Int)], _ from: Int, _ to: Int, _ angle: CGFloat) {
    let path = NSBezierPath()
    for (i, point) in points.enumerated() {
      let p = NSPoint(x:point.0, y:point.1)
      if i == 0 {path.move(to:p)} else {path.line(to:p)}
    }
    path.close()
    NSGradient(starting:color(from), ending:color(to))!.draw(in:path,angle:angle)
  }
  facet([(208,386),(450,781),(574,781),(337,307)],0x41EABB,0xE7FFEB,70)
  facet([(450,781),(574,781),(815,386),(688,307)],0x00A3B0,0x58F8D3,20)
  facet([(337,307),(446,439),(815,386),(688,307),(512,202)],
        0x1679AE,0x63EBD8,75)
  facet([(337,307),(446,439),(815,386),(512,339)],
        0xB7FFE5,0x53F6D2,-12)
  ctx.flushGraphics()
  NSGraphicsContext.restoreGraphicsState()
  return image.representation(using:.png,properties:[:])!
}

var entries: [[String:String]] = []
for size in [16,32,128,256,512] {
  for scale in [1,2] {
    let label = "\(size)x\(size)"
    let name = "icon_\(label)\(scale == 2 ? "@2x" : "").png"
    let data = draw(size * scale)
    for dest in [iconset,catalog] {
      try data.write(to:dest.appendingPathComponent(name))
    }
    entries.append(["filename":name,"idiom":"mac","scale":"\(scale)x","size":label])
  }
}
let info: [String:Any] = ["author":"xcode","version":1]
for (folder,content) in [(catalog,["images":entries,"info":info] as [String:Any]),
                         (catalog.deletingLastPathComponent(),["info":info])] {
  try JSONSerialization.data(withJSONObject:content, options:[.prettyPrinted,.sortedKeys])
    .write(to:folder.appendingPathComponent("Contents.json"))
}
