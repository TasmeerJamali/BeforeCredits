import Combine
import FamilyControls
import SwiftUI

@main
@MainActor
struct BeforeCreditsApp: App {
    @StateObject private var model = ShieldModel()

    var body: some Scene {
        WindowGroup { ShieldHome(model: model) }
    }
}

@MainActor
private struct ShieldHome: View {
    @ObservedObject var model: ShieldModel
    @Environment(\.scenePhase) private var scenePhase
    @State private var editing = false
    @State private var confirmReveal = false
    @State private var draft = FamilyActivitySelection()

    private let ink = Color(red: 0.08, green: 0.10, blue: 0.08)
    private let lime = Color(red: 0.80, green: 0.93, blue: 0.48)
    private let paper = Color(red: 0.94, green: 0.92, blue: 0.84)
    private var active: Bool { !model.shielded.isEmpty }
    private var selectedCount: Int { model.selection.applicationTokens.count }
    private var allowed: Bool { model.status == .approved }
    private func countText(_ count: Int) -> String { "\(count) \(count == 1 ? "app" : "apps")" }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    HStack(spacing: 8) {
                        Image(systemName: "film").foregroundStyle(lime)
                        Text("BeforeCredits").font(.headline)
                    }
                    VStack(alignment: .leading, spacing: 10) {
                        Label("App shield", systemImage: active ? "shield.fill" : "shield")
                            .font(.subheadline.weight(.semibold))
                        Text(active ? "Shield on" : "Shield off")
                            .font(.system(.largeTitle, design: .serif).bold())
                        Text(active ? "Screen Time has a shield set for \(countText(model.shielded.count))." : "Choose the apps you want covered before a feed opens.")
                    }
                    .padding(22)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(paper, in: RoundedRectangle(cornerRadius: 16))
                    .foregroundStyle(ink)

                    if !allowed {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("Screen Time access").font(.headline)
                            Text("Allow BeforeCredits to set a shield on the apps you choose.").font(.subheadline)
                            Button(model.requesting ? "Requesting access…" : "Allow Screen Time access") {
                                Task { await model.requestAccess() }
                            }
                            .buttonStyle(.borderedProminent)
                            .disabled(model.requesting)
                            .tint(lime).foregroundStyle(ink)
                        }
                    }

                    if allowed {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("Your app list").font(.headline)
                            Text(model.needsFreshSelection ? "Choose fresh apps after checking Screen Time access." : "\(countText(selectedCount)) selected for the next shield.")
                                .font(.subheadline)
                            Button(selectedCount == 0 || model.needsFreshSelection ? "Choose apps" : "Edit app list") {
                                draft = model.needsFreshSelection ? FamilyActivitySelection() : model.selection
                                editing = true
                            }
                            .buttonStyle(.bordered)
                            .tint(lime)
                        }
                    }
                    if active {
                        Button("Reveal apps…") { confirmReveal = true }
                            .buttonStyle(.borderedProminent).tint(lime).foregroundStyle(ink)
                    } else if allowed {
                        Button("Turn shield on") { model.arm() }
                            .buttonStyle(.borderedProminent).tint(lime).foregroundStyle(ink)
                            .disabled(selectedCount == 0 || model.needsFreshSelection)
                    }
                    if let message = model.message {
                        Text(message).font(.callout)
                            .accessibilityLabel("Status. " + message)
                    }
                    Divider()
                    Text("Notifications, widgets and background sound can still carry spoilers. Hide previews and turn media volume down when you need silence.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                .frame(maxWidth: 480, alignment: .leading)
                .frame(maxWidth: .infinity)
                .padding(24)
            }
            .background(ink.ignoresSafeArea())
            .preferredColorScheme(.dark)
            .confirmationDialog("Reveal your guarded apps?", isPresented: $confirmReveal, titleVisibility: .visible) {
                Button("Reveal apps", role: .destructive) { model.reveal() }
                Button("Keep shield on", role: .cancel) {}
            } message: {
                Text("Their feeds and media will be accessible. This shield stays off until you turn it on again.")
            }
            .sheet(isPresented: $editing) { editor }
        }
        .onReceive(AuthorizationCenter.shared.$authorizationStatus.removeDuplicates().receive(on: RunLoop.main)) { status in
            model.syncAccess(status)
            if status != .approved { editing = false }
        }
        .onChange(of: scenePhase) { phase in
            if phase == .active { model.syncAccess(AuthorizationCenter.shared.authorizationStatus) }
        }
    }

    private var editor: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 10) {
                Text("Choose up to \(ShieldModel.maximumApps) individual apps. Leave BeforeCredits and Settings available.")
                    .font(.callout).padding(.horizontal)
                if active {
                    Text("This list applies the next time you turn on the shield.")
                        .font(.footnote).padding(.horizontal)
                }
                FamilyActivityPicker(selection: $draft)
                if let problem = model.problem(with: draft) {
                    Text(problem).font(.footnote).padding(.horizontal)
                }
                if let message = model.message { Text(message).font(.footnote).padding(.horizontal) }
            }
            .navigationTitle("Choose apps")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { editing = false }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save list") { if model.save(draft) { editing = false } }
                        .disabled(!allowed || model.problem(with: draft) != nil)
                }
            }
        }
    }
}
