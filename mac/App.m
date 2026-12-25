#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#import "Glass.h"

static NSString *const appName = @"SCUT 词汇练习";

static NSMenu *addMenu(NSMenu *bar, NSString *name) {
    NSMenuItem *item = [bar addItemWithTitle:name action:NULL keyEquivalent:@""];
    item.submenu = [[NSMenu alloc] initWithTitle:name];
    return item.submenu;
}

static void configureMenu(void) {
    NSMenu *bar = [NSMenu new];
    NSMenu *app = addMenu(bar, appName);
    [app addItemWithTitle:@"关于 SCUT 词汇练习" action:@selector(orderFrontStandardAboutPanel:) keyEquivalent:@""];
    [app addItem:NSMenuItem.separatorItem];
    [app addItemWithTitle:@"隐藏 SCUT 词汇练习" action:@selector(hide:) keyEquivalent:@"h"];
    [app addItemWithTitle:@"隐藏其他" action:@selector(hideOtherApplications:) keyEquivalent:@"h"].keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagOption;
    [app addItemWithTitle:@"全部显示" action:@selector(unhideAllApplications:) keyEquivalent:@""];
    [app addItem:NSMenuItem.separatorItem];
    [app addItemWithTitle:@"退出 SCUT 词汇练习" action:@selector(terminate:) keyEquivalent:@"q"];
    NSMenu *edit = addMenu(bar, @"编辑");
    [edit addItemWithTitle:@"撤销" action:@selector(undo:) keyEquivalent:@"z"];
    [edit addItemWithTitle:@"重做" action:@selector(redo:) keyEquivalent:@"Z"];
    [edit addItem:NSMenuItem.separatorItem];
    [edit addItemWithTitle:@"剪切" action:@selector(cut:) keyEquivalent:@"x"];
    [edit addItemWithTitle:@"拷贝" action:@selector(copy:) keyEquivalent:@"c"];
    [edit addItemWithTitle:@"粘贴" action:@selector(paste:) keyEquivalent:@"v"];
    [edit addItemWithTitle:@"全选" action:@selector(selectAll:) keyEquivalent:@"a"];
    NSMenu *window = addMenu(bar, @"窗口");
    [window addItemWithTitle:@"最小化" action:@selector(performMiniaturize:) keyEquivalent:@"m"];
    [window addItemWithTitle:@"缩放" action:@selector(performZoom:) keyEquivalent:@""];
    [window addItemWithTitle:@"切换全屏" action:@selector(toggleFullScreen:) keyEquivalent:@"f"].keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagControl;
    [window addItem:NSMenuItem.separatorItem];
    [window addItemWithTitle:@"关闭窗口" action:@selector(performClose:) keyEquivalent:@"w"];
    NSApp.mainMenu = bar;
    NSApp.windowsMenu = window;
}

static NSAlert *makeAlert(NSString *message, BOOL cancel) {
    NSAlert *alert = [NSAlert new];
    alert.messageText = appName;
    alert.informativeText = message;
    [alert addButtonWithTitle:@"确定"];
    if (cancel) [alert addButtonWithTitle:@"取消"];
    return alert;
}

@interface PracticeApp : NSObject <NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler>
@property(nonatomic, strong) NSWindow *window;
@property(nonatomic, strong) WKWebView *view;
@property(nonatomic, strong) NSURL *entry;
@property(nonatomic, strong) SCUTGlassOverlay *overlay;
@end

@implementation PracticeApp

- (void)configureView:(NSRect)content store:(WKWebsiteDataStore *)store {
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.websiteDataStore = store;
    [config.userContentController addScriptMessageHandler:self name:@"saveJSON"];
    if (SCUTGlassOverlay.available && self.window) {
        [config.userContentController addScriptMessageHandler:self name:@"glass"];
    }
    self.view = [[WKWebView alloc] initWithFrame:content configuration:config];
    self.view.UIDelegate = self;
    self.view.navigationDelegate = self;
}

- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    configureMenu();
    NSRect area = NSScreen.mainScreen.visibleFrame;
    CGFloat height = SCUTGlassOverlay.available ? 892 : 860;
    NSRect content = NSMakeRect(0, 0, MIN(1240, area.size.width - 40), MIN(height, area.size.height - 70));
    NSWindowStyleMask style = NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable;
    if (SCUTGlassOverlay.available) style |= NSWindowStyleMaskFullSizeContentView;
    self.window = [[NSWindow alloc] initWithContentRect:content styleMask:style backing:NSBackingStoreBuffered defer:NO];
    self.window.title = appName;
    self.window.releasedWhenClosed = NO;
    self.window.contentMinSize = NSMakeSize(390, 500);
    self.window.tabbingMode = NSWindowTabbingModeDisallowed;
    [self.window center];
    [self.window setFrameAutosaveName:@"PracticeMainWindow"];

    [self configureView:content store:WKWebsiteDataStore.defaultDataStore];
    if (SCUTGlassOverlay.available) {
        self.overlay = [[SCUTGlassOverlay alloc] initWithWindow:self.window webView:self.view];
    } else {
        self.window.contentView = self.view;
    }
    [self.window makeFirstResponder:self.view];
    [self.window makeKeyAndOrderFront:nil];
    if (@available(macOS 14.0, *)) {
        [NSApp activate];
    } else {
        [NSApp activateIgnoringOtherApps:YES];
    }
    self.entry = [NSBundle.mainBundle URLForResource:@"app" withExtension:@"html"];
    if (self.entry) {
        [self.view loadFileURL:self.entry allowingReadAccessToURL:self.entry];
    } else {
        [makeAlert(@"安装包中缺少练习页面，请重新解压应用。", NO) beginSheetModalForWindow:self.window completionHandler:nil];
    }
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender {
    return YES;
}

// 仅允许打开内置页面，避免其他网页调用本地导出接口。
- (BOOL)isEntry:(NSURL *)url {
    return url.isFileURL && [url.URLByResolvingSymlinksInPath.path isEqualToString:self.entry.URLByResolvingSymlinksInPath.path];
}

- (void)webView:(WKWebView *)view decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))reply {
    reply([self isEntry:action.request.URL] ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView *)view {
    [self.overlay hide];
    [view loadFileURL:self.entry allowingReadAccessToURL:self.entry];
}

- (void)webView:(WKWebView *)view didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    if (error.code == NSURLErrorCancelled) return;
    [makeAlert([@"无法载入练习页面。" stringByAppendingString:error.localizedDescription], NO) beginSheetModalForWindow:self.window completionHandler:nil];
}

// 打开系统文件选择器，所选文件交给页面中的 File API 处理。
- (void)webView:(WKWebView *)view runOpenPanelWithParameters:(WKOpenPanelParameters *)params initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(NSArray<NSURL *> *))reply {
    if (!frame.mainFrame || ![self isEntry:view.URL]) { reply(nil); return; }
    NSOpenPanel *panel = NSOpenPanel.openPanel;
    panel.allowedContentTypes = @[UTTypeJSON];
    panel.allowsMultipleSelection = params.allowsMultipleSelection;
    panel.canChooseDirectories = NO;
    panel.canChooseFiles = YES;
    panel.prompt = @"导入";
    [panel beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse choice) {
        reply(choice == NSModalResponseOK ? panel.URLs : nil);
    }];
}

// 页面只能提供建议文件名和 JSON 内容。实际路径由用户在系统面板内指定。
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)msg {
    if (!msg.frameInfo.mainFrame || msg.webView != self.view || ![self isEntry:msg.webView.URL]) return;
    if (![msg.body isKindOfClass:NSDictionary.class]) return;
    if ([msg.name isEqualToString:@"glass"]) {
        [self.overlay synchronize:msg.body];
        return;
    }
    if (![msg.name isEqualToString:@"saveJSON"]) return;
    NSString *filename = msg.body[@"filename"];
    NSString *text = msg.body[@"text"];
    if (![text isKindOfClass:NSString.class]) return;
    NSData *data = [text dataUsingEncoding:NSUTF8StringEncoding];
    if (![NSJSONSerialization JSONObjectWithData:data options:0 error:nil]) {
        [makeAlert(@"备份内容并非有效的 JSON，未写入文件。", NO) beginSheetModalForWindow:self.window completionHandler:nil];
        return;
    }
    if (![filename isKindOfClass:NSString.class] || ![filename.pathExtension.lowercaseString isEqualToString:@"json"]) filename = @"SCUT-备份.json";
    NSSavePanel *panel = NSSavePanel.savePanel;
    panel.allowedContentTypes = @[UTTypeJSON];
    panel.canCreateDirectories = YES;
    panel.nameFieldStringValue = filename.lastPathComponent;
    panel.prompt = @"导出";
    [panel beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse choice) {
        if (choice != NSModalResponseOK) return;
        NSError *error = nil;
        if (![data writeToURL:panel.URL options:NSDataWritingAtomic error:&error]) {
            [makeAlert([@"文件未保存。" stringByAppendingString:error.localizedDescription], NO) beginSheetModalForWindow:self.window completionHandler:nil];
        }
    }];
}

- (void)webView:(WKWebView *)view runJavaScriptAlertPanelWithMessage:(NSString *)message initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(void))reply {
    [makeAlert(message, NO) beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse r) { reply(); }];
}

- (void)webView:(WKWebView *)view runJavaScriptConfirmPanelWithMessage:(NSString *)message initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(BOOL))reply {
    [makeAlert(message, YES) beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse r) { reply(r == NSAlertFirstButtonReturn); }];
}

- (void)webView:(WKWebView *)view runJavaScriptTextInputPanelWithPrompt:(NSString *)prompt defaultText:(NSString *)initial initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(NSString *))reply {
    NSAlert *alert = makeAlert(prompt, YES);
    NSTextField *field = [[NSTextField alloc] initWithFrame:NSMakeRect(0, 0, 320, 25)];
    field.stringValue = initial ?: @"";
    alert.accessoryView = field;
    alert.window.initialFirstResponder = field;
    [alert beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse r) {
        reply(r == NSAlertFirstButtonReturn ? field.stringValue : nil);
    }];
}
@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        [NSApplication sharedApplication];
        [NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];
        __attribute__((objc_precise_lifetime)) PracticeApp *delegate = [PracticeApp new];
        NSApp.delegate = delegate;
        [NSApp run];
    }
    return 0;
}
