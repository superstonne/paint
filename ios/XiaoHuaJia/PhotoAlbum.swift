import Photos
import UIKit

/// 往系统相册里添加图片。只要“添加”权限，看不到相册里的其他照片。
enum PhotoAlbum {
    struct NotAllowed: LocalizedError {
        var errorDescription: String? { "请到 设置 → 隐私与安全性 → 照片，允许“小画家”添加照片" }
    }

    static func add(_ image: UIImage) async throws {
        let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
        guard status == .authorized || status == .limited else { throw NotAllowed() }
        try await PHPhotoLibrary.shared().performChanges {
            PHAssetChangeRequest.creationRequestForAsset(from: image)
        }
    }
}
