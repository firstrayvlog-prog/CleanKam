import SwiftUI

// MARK: - Status badge

struct StatusBadge: View {
    let status: ContentStatus
    var compact = false

    var body: some View {
        Label(compact ? status.shortLabel : status.label, systemImage: status.systemImage)
            .font(.caption.weight(.medium))
            .labelStyle(.titleAndIcon)
            .padding(.horizontal, 7)
            .padding(.vertical, 3)
            .background(color.opacity(0.14), in: Capsule())
            .foregroundStyle(color)
            .help(status.explanation)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Content status: \(status.label). \(status.explanation)")
    }

    private var color: Color {
        switch status {
        case .verified: .green
        case .reference: .blue
        case .sample: .orange
        case .generated: .purple
        case .userCreated: .teal
        case .gap: .red
        }
    }
}

struct Chip: View {
    let text: String
    var systemImage: String?

    var body: some View {
        Group {
            if let systemImage { Label(text, systemImage: systemImage) } else { Text(text) }
        }
        .font(.caption)
        .padding(.horizontal, 6)
        .padding(.vertical, 2)
        .background(.quaternary, in: Capsule())
    }
}

// MARK: - Bookmark

struct BookmarkButton: View {
    @Environment(UserStore.self) private var store
    let ref: ItemRef

    var body: some View {
        let on = store.isBookmarked(ref)
        Button {
            store.toggleBookmark(ref)
        } label: {
            Label(on ? "Bookmarked" : "Bookmark", systemImage: on ? "bookmark.fill" : "bookmark")
        }
        .help(on ? "Remove bookmark" : "Bookmark this")
        .keyboardShortcut("d", modifiers: .command)
        .accessibilityLabel(on ? "Remove bookmark" : "Add bookmark")
    }
}

// MARK: - Layout helpers

struct DetailSection<Content: View>: View {
    let title: String
    var systemImage: String?
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Group {
                if let systemImage { Label(title, systemImage: systemImage) } else { Text(title) }
            }
            .font(.headline)
            .accessibilityAddTraits(.isHeader)
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct BulletList: View {
    let items: [String]
    var symbol = "circle.fill"

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            ForEach(Array(items.enumerated()), id: \.offset) { _, item in
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Image(systemName: symbol)
                        .font(.system(size: 5))
                        .foregroundStyle(.secondary)
                        .accessibilityHidden(true)
                    Text(item)
                        .fixedSize(horizontal: false, vertical: true)
                        .textSelection(.enabled)
                }
            }
        }
    }
}

struct Card<Content: View>: View {
    let title: String
    var systemImage: String
    var trailing: AnyView? = nil
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Label(title, systemImage: systemImage)
                    .font(.headline)
                    .accessibilityAddTraits(.isHeader)
                Spacer()
                if let trailing { trailing }
            }
            content
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .topLeading)
        .background(.background.secondary, in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(.separator.opacity(0.5)))
    }
}

struct ProgressRow: View {
    let title: String
    let value: Int
    let total: Int
    var tint: Color = .accentColor

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(title)
                Spacer()
                Text("\(value) of \(total)").monospacedDigit().foregroundStyle(.secondary)
            }
            .font(.callout)
            ProgressView(value: Double(value), total: Double(max(total, 1)))
                .tint(tint)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(title): \(value) of \(total)")
    }
}

// MARK: - Personal annotation

struct AnnotationEditor: View {
    @Environment(UserStore.self) private var store
    let ref: ItemRef
    @State private var text = ""
    @State private var loadedKey: String?

    var body: some View {
        DetailSection(title: "My notes", systemImage: "square.and.pencil") {
            TextEditor(text: $text)
                .font(.body)
                .frame(minHeight: 80)
                .scrollContentBackground(.hidden)
                .padding(6)
                .background(.background.secondary, in: RoundedRectangle(cornerRadius: 8))
                .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(.separator.opacity(0.6)))
                .accessibilityLabel("My notes on this item")
            Text("Private to this Mac. Saved as you type.")
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        .onAppear(perform: load)
        .onChange(of: ref) { _, _ in load() }
        .onChange(of: text) { _, newValue in
            guard loadedKey == ref.key else { return }
            store.setAnnotation(newValue, for: ref)
        }
    }

    private func load() {
        loadedKey = nil
        text = store.annotation(for: ref)
        loadedKey = ref.key
    }
}

// MARK: - Misc

extension View {
    /// Standard readable column width for long-form reading on wide screens.
    func readableWidth() -> some View {
        frame(maxWidth: 760, alignment: .leading)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}

extension Date {
    var relativeDescription: String {
        let f = RelativeDateTimeFormatter()
        f.unitsStyle = .full
        return f.localizedString(for: self, relativeTo: Date())
    }
}
