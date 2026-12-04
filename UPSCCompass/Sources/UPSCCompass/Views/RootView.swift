import SwiftUI

struct RootView: View {
    @Environment(AppRouter.self) private var router
    @Environment(UserStore.self) private var store
    @Environment(ContentLibrary.self) private var library

    var body: some View {
        @Bindable var router = router
        NavigationSplitView {
            List(selection: $router.section) {
                Section("Study") {
                    ForEach([SidebarItem.dashboard, .syllabus, .pyqs, .notes, .habits]) { item in
                        Label(item.title, systemImage: item.systemImage).tag(item)
                    }
                }
                Section("Manage") {
                    Label(SidebarItem.content.title, systemImage: SidebarItem.content.systemImage)
                        .tag(SidebarItem.content)
                }
            }
            .navigationSplitViewColumnWidth(min: 190, ideal: 210, max: 260)
            .safeAreaInset(edge: .bottom) {
                Text("Independent study aid. Not affiliated with UPSC.")
                    .font(.caption2)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.leading)
                    .padding(10)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        } detail: {
            Group {
                switch router.section ?? .dashboard {
                case .dashboard: DashboardView()
                case .syllabus: SyllabusView()
                case .pyqs: PYQSectionView()
                case .notes: NotesView()
                case .habits: HabitsView()
                case .content: ContentSourcesView()
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .overlay(alignment: .bottom) {
            if let error = store.lastSaveError {
                Text(error)
                    .font(.callout)
                    .padding(10)
                    .background(.red.opacity(0.15), in: RoundedRectangle(cornerRadius: 8))
                    .padding()
                    .accessibilityAddTraits(.isStaticText)
            }
        }
        .sheet(isPresented: Binding(
            get: { !store.preferences.hasSeenWelcome },
            set: { shown in if !shown { store.setPreferences { $0.hasSeenWelcome = true } } }
        )) {
            WelcomeSheet()
        }
    }
}

struct WelcomeSheet: View {
    @Environment(UserStore.self) private var store
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Welcome to UPSC Compass")
                .font(.largeTitle.bold())
            Text("A calm, offline study companion for the Civil Services Examination.")
                .font(.title3)
                .foregroundStyle(.secondary)

            VStack(alignment: .leading, spacing: 10) {
                bullet("list.bullet.rectangle", "Read the official syllabus line by line, with plain-language explanations of what each phrase asks of you.")
                bullet("questionmark.square.dashed", "Practise questions. Real PYQs are only shown when imported with a source; anything written for practice is labelled ‘Generated’.")
                bullet("book.closed", "Revise from short, original NCERT-based notes. The bundled notes are samples, not full coverage.")
                bullet("checklist", "Build a study routine you can sustain: small targets, a clear plan for when and where, and rest days that count.")
            }

            GroupBox {
                Label {
                    Text("Every item shows a badge — Verified, Reference, Sample, Generated, Yours, or Gap — so you always know how much to trust it. This app is not affiliated with UPSC and cannot promise exam results.")
                        .fixedSize(horizontal: false, vertical: true)
                } icon: {
                    Image(systemName: "info.circle")
                }
            }

            HStack {
                Spacer()
                Button("Get started") {
                    store.setPreferences { $0.hasSeenWelcome = true }
                    dismiss()
                }
                .keyboardShortcut(.defaultAction)
                .controlSize(.large)
            }
        }
        .padding(28)
        .frame(width: 560)
    }

    private func bullet(_ icon: String, _ text: String) -> some View {
        Label {
            Text(text).fixedSize(horizontal: false, vertical: true)
        } icon: {
            Image(systemName: icon).foregroundStyle(.tint).frame(width: 22)
        }
    }
}
