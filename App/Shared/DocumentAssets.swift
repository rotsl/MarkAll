// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import Foundation
import ImageIO
import UniformTypeIdentifiers

enum DocumentAssets {
    static func reference(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        let decoded = trimmed.removingPercentEncoding ?? trimmed
        let pairs: [Character:Character] = ["'":"'", "\"":"\"", "‘":"’", "“":"”", "<":">"]
        if decoded.count >= 2, let first=decoded.first, let close=pairs[first], decoded.last==close {
            return String(decoded.dropFirst().dropLast())
        }
        return decoded
    }

    static func resolve(_ raw: String, beside document: URL?, workspace: URL?, permitted: Set<URL> = []) -> URL? {
        let decoded = reference(raw)
        let root = (workspace ?? document?.deletingLastPathComponent())?.resolvingSymlinksInPath()
        guard !decoded.contains("\0"), !decoded.contains("\\") else { return nil }
        let absolute = decoded.hasPrefix("/") || decoded.hasPrefix("file:///")
        if !absolute && decoded.contains(":") { return nil }
        let path = decoded.hasPrefix("file:///") ? String(decoded.dropFirst(7)) : decoded
        if absolute {
            let candidate = URL(fileURLWithPath:path).standardizedFileURL.resolvingSymlinksInPath()
            if permitted.contains(candidate) { return candidate }
        }
        guard let root else { return nil }
        let bases = absolute ? [URL(fileURLWithPath: "/")] : [document?.deletingLastPathComponent(),root].compactMap { $0 }
        for base in bases {
            let candidate = absolute ? URL(fileURLWithPath:path) : base.appendingPathComponent(path)
            for ext in candidate.pathExtension.isEmpty ? ["","ma","md","mw"] : [""] {
                let file = (ext.isEmpty ? candidate : candidate.appendingPathExtension(ext)).standardizedFileURL.resolvingSymlinksInPath()
                guard file.path.hasPrefix(root.path + "/"),
                      !file.path.dropFirst(root.path.count).split(separator:"/").contains(where:{$0.hasPrefix(".")}),
                      !WorkspaceFile.excluded(file),
                      (try? file.resourceValues(forKeys:[.isRegularFileKey]).isRegularFile) == true else { continue }
                return file
            }
        }
        return nil
    }

    static func read(_ source: String, beside url: URL?, workspace: URL?, permitted: Set<URL> = [], replacements: [String:URL] = [:]) -> [String:String] {
        var files = [String:String]()
        var remaining = 128 * 1024 * 1024
        var paths = source.matches(of: #/!\[[^\]\n]*\]\(([^)\n]+)\)/#).map { String($0.1) }
        if source.hasPrefix("---"), let header = source.components(separatedBy: "\n---").first {
            for line in header.split(whereSeparator: \.isNewline) where line.hasPrefix("bibliography:") || line.hasPrefix("csl:") {
                paths += line.dropFirst(line.hasPrefix("csl:") ? 4 : 13).split(separator: ",").map {
                    $0.trimmingCharacters(in: CharacterSet(charactersIn: " []\"'"))
                }.filter { $0.lowercased().hasSuffix(".bib") || $0.lowercased().hasSuffix(".csl") }
            }
        }
        for raw in paths {
            let path = raw
            let replacement = replacements[raw].flatMap { permitted.contains($0) ? $0 : nil }
            guard files[path] == nil, let file = replacement ?? resolve(raw, beside: url, workspace: workspace, permitted: permitted) else { continue }
            let ext = file.pathExtension.lowercased()
            guard ["csl","bib","png","jpg","jpeg","webp","gif","svg","tif","tiff","pdf","m4a","mp3","wav","mp4","mov"].contains(ext),
                  let info = try? file.resourceValues(forKeys: [.isRegularFileKey,.fileSizeKey]),
                  info.isRegularFile == true, let size = info.fileSize, size <= remaining,
                  var data = try? Data(contentsOf: file) else { continue }
            if ext == "pdf" || ext == "tif" || ext == "tiff" {
                files["original:" + path] = data.base64EncodedString()
                remaining -= data.count
                let options = [kCGImageSourceCreateThumbnailFromImageAlways:true,
                               kCGImageSourceThumbnailMaxPixelSize:2048] as CFDictionary
                guard let image = CGImageSourceCreateWithData(data as CFData,nil),
                      let first = CGImageSourceCreateThumbnailAtIndex(image,0,options) else { continue }
                let result = NSMutableData()
                guard let dest = CGImageDestinationCreateWithData(result, UTType.png.identifier as CFString, 1, nil) else { continue }
                CGImageDestinationAddImage(dest,first,nil)
                guard CGImageDestinationFinalize(dest) else { continue }
                data = result as Data
            }
            guard data.count <= remaining else { continue }
            remaining -= data.count
            files[path] = data.base64EncodedString()
        }
        return files
    }
}
