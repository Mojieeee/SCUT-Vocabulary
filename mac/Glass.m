#import "Glass.h"
#import <QuartzCore/QuartzCore.h>

#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 260000
// 原生按钮沿用键盘焦点、辅助功能和按压行为。图标由系统 SF Symbols 提供。
@interface SCUTBarButton : NSButton
@property(nonatomic, strong) NSTrackingArea *hoverArea;
@property(nonatomic) BOOL hovering;
@end

@implementation SCUTBarButton
- (void)updateTrackingAreas {
    [super updateTrackingAreas];
    if (self.hoverArea) [self removeTrackingArea:self.hoverArea];
    self.hoverArea = [[NSTrackingArea alloc] initWithRect:NSZeroRect
        options:NSTrackingMouseEnteredAndExited | NSTrackingActiveInKeyWindow | NSTrackingInVisibleRect
          owner:self userInfo:nil];
    [self addTrackingArea:self.hoverArea];
}

- (void)mouseEntered:(NSEvent *)event {
    self.hovering = YES;
    self.needsDisplay = YES;
}

- (void)mouseExited:(NSEvent *)event {
    self.hovering = NO;
    self.needsDisplay = YES;
}

- (void)drawRect:(NSRect)dirtyRect {
    if (self.hovering && self.window.isKeyWindow && !self.isAccessibilitySelected) {
        [[NSColor.labelColor colorWithAlphaComponent:.075] setFill];
        CGFloat r = NSHeight(self.bounds) * .5;
        [[NSBezierPath bezierPathWithRoundedRect:self.bounds xRadius:r yRadius:r] fill];
    }
    [super drawRect:dirtyRect];
}

- (void)keyDown:(NSEvent *)event {
    if (self.tag < 4 && (event.keyCode == 123 || event.keyCode == 124)) {
        NSInteger next = (self.tag + (event.keyCode == 123 ? 3 : 1)) % 4;
        for (NSView *other in self.superview.subviews) {
            if ([other isKindOfClass:SCUTBarButton.class] && other.tag == next) {
                [self.window makeFirstResponder:other];
                [(NSButton *)other performClick:nil];
                return;
            }
        }
    }
    [super keyDown:event];
}
@end

API_AVAILABLE(macos(26.0))
@interface SCUTBar : NSGlassEffectView
@property(nonatomic, strong) NSArray<SCUTBarButton *> *buttons;
@property(nonatomic, strong) NSView *selection;
@property(nonatomic) NSInteger selectedTab;
@property(nonatomic) BOOL dark;
- (instancetype)initForTools:(BOOL)tools target:(id)target action:(SEL)action;
- (void)applyFrame:(NSRect)frame dark:(BOOL)dark tab:(NSInteger)tab;
@end

@implementation SCUTBar
- (instancetype)initForTools:(BOOL)tools target:(id)target action:(SEL)action {
    self = [super initWithFrame:tools ? NSMakeRect(0, 0, 100, 46) : NSMakeRect(0, 0, 490, 52)];
    if (!self) return nil;
    self.hidden = YES;
    self.style = NSGlassEffectViewStyleRegular;
    self.cornerRadius = NSHeight(self.bounds) * .5;
#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 270000
    if (@available(macOS 27.0, *)) self.effectIsInteractive = YES;
#endif
    NSView *content = [[NSView alloc] initWithFrame:self.bounds];
    content.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    self.contentView = content;
    self.selectedTab = -1;
    if (!tools) {
        self.selection = [[NSView alloc] initWithFrame:NSZeroRect];
        self.selection.wantsLayer = YES;
        [content addSubview:self.selection];
    }
    NSArray *names = @[@"词汇练习", @"错题本", @"收藏夹", @"练习记录", @"切换到深色", @"设置"];
    NSArray *symbols = @[@"book", @"rectangle.stack.badge.minus", @"star", @"clock.arrow.circlepath", @"moon", @"gearshape"];
    NSMutableArray *buttons = [NSMutableArray array];
    for (NSInteger i = tools ? 4 : 0; i < (tools ? 6 : 4); i++) {
        SCUTBarButton *b = [[SCUTBarButton alloc] initWithFrame:NSZeroRect];
        b.target = target;
        b.action = action;
        b.tag = i;
        b.bordered = NO;
        b.imagePosition = tools ? NSImageOnly : NSImageLeading;
        b.imageHugsTitle = YES;
        b.title = tools ? @"" : [@" " stringByAppendingString:names[i]];
        b.image = [NSImage imageWithSystemSymbolName:symbols[i] accessibilityDescription:nil];
        b.symbolConfiguration = [NSImageSymbolConfiguration configurationWithPointSize:tools ? 18.5 : 15.5 weight:NSFontWeightMedium];
        b.font = [NSFont systemFontOfSize:14 weight:NSFontWeightMedium];
        b.alignment = NSTextAlignmentCenter;
        b.accessibilityLabel = names[i];
        b.toolTip = names[i];
        b.focusRingType = NSFocusRingTypeExterior;
        [content addSubview:b];
        [buttons addObject:b];
    }
    self.buttons = buttons;
    return self;
}

- (void)applyFrame:(NSRect)frame dark:(BOOL)dark tab:(NSInteger)tab {
    BOOL changedSize = !NSEqualSizes(self.frame.size, frame.size);
    BOOL changedTheme = !self.appearance || dark != self.dark;
    BOOL animate = !self.hidden && !changedSize && !changedTheme && self.selectedTab != tab &&
        !NSWorkspace.sharedWorkspace.accessibilityDisplayShouldReduceMotion;
    if (!NSEqualRects(frame, self.frame)) self.frame = frame;
    if (!changedSize && !changedTheme && !self.hidden && self.selectedTab == tab) return;
    self.dark = dark;
    self.selectedTab = tab;
    // 只修改胶囊外观。网页仍能收到系统深浅色变化，跟随系统选项不会被锁定。
    self.appearance = [NSAppearance appearanceNamed:dark ? NSAppearanceNameDarkAqua : NSAppearanceNameAqua];
    self.cornerRadius = NSHeight(self.bounds) / 2;
    BOOL tools = self.selection == nil;
    if (tools && changedTheme) {
        NSButton *theme = self.buttons.firstObject;
        theme.image = [NSImage imageWithSystemSymbolName:dark ? @"sun.max" : @"moon" accessibilityDescription:nil];
        theme.accessibilityLabel = dark ? @"切换到浅色" : @"切换到深色";
        theme.toolTip = theme.accessibilityLabel;
    }
    CGFloat inset = tools ? 3 : 5;
    CGFloat w = (NSWidth(self.bounds) - inset * 2) / self.buttons.count;
    CGFloat h = NSHeight(self.bounds) - inset * 2;
    // 用系统蓝衍生出对比度更高的蓝色，让日间天空和夜色下的选中标签都清晰可见。
    NSColor *accent = [NSColor.systemBlueColor blendedColorWithFraction:dark ? .65 : .42
                                                               ofColor:dark ? NSColor.whiteColor : NSColor.blackColor];
    for (SCUTBarButton *b in self.buttons) {
        BOOL active = !tools && b.tag == tab;
        b.contentTintColor = active ? accent : NSColor.labelColor;
        b.accessibilitySelected = active;
        if (self.hidden) b.hovering = NO;
        b.frame = NSMakeRect(inset + (b.tag % 4) * w, inset, w, h);
    }
    if (!tools) {
        NSView *pill = self.selection;
        NSRect position = self.buttons[tab].frame;
        pill.layer.cornerRadius = h / 2;
        NSColor *fill = dark ? [NSColor colorWithRed:.06 green:.34 blue:.95 alpha:.38]
                             : [NSColor colorWithRed:.87 green:.95 blue:1 alpha:.62];
        pill.layer.backgroundColor = fill.CGColor;
        pill.layer.borderWidth = .6;
        pill.layer.borderColor = [NSColor.whiteColor colorWithAlphaComponent:dark ? .18 : .42].CGColor;
        if (animate) {
            [NSAnimationContext runAnimationGroup:^(NSAnimationContext *animation) {
                animation.duration = .29;
                animation.timingFunction = [CAMediaTimingFunction functionWithControlPoints:.24 :.91 :.32 :1.04];
                pill.animator.frame = position;
            } completionHandler:nil];
        } else {
            pill.frame = position;
        }
    }
    self.hidden = NO;
}
@end

// 布局消息只包含网页控件的只读边界。以实际视口做坐标换算，支持缩放与横纵坐标系变化。
static BOOL validNumbers(id values, NSUInteger n) {
    if (![values isKindOfClass:NSArray.class] || [values count] != n) return NO;
    for (id number in values) {
        if (![number isKindOfClass:NSNumber.class] || !isfinite([number doubleValue])) return NO;
    }
    return YES;
}

static NSRect nativeRect(NSArray *box, NSSize viewport, NSSize size) {
    CGFloat sx = size.width / viewport.width;
    CGFloat sy = size.height / viewport.height;
    CGFloat h = [box[3] doubleValue] * sy;
    return NSMakeRect(round([box[0] doubleValue] * sx), round(size.height - [box[1] doubleValue] * sy - h),
                      round([box[2] doubleValue] * sx), round(h));
}
#endif

@interface SCUTGlassOverlay ()
@property(nonatomic, weak) WKWebView *webView;
@property(nonatomic, strong) NSView *nav;
@property(nonatomic, strong) NSView *tools;
@end

@implementation SCUTGlassOverlay
+ (BOOL)available {
#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 260000
    if (@available(macOS 26.0, *)) return YES;
#endif
    return NO;
}

- (instancetype)initWithWindow:(NSWindow *)window webView:(WKWebView *)webView {
    self = [super init];
    if (!self) return nil;
    self.webView = webView;
#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 260000
    if (@available(macOS 26.0, *)) {
        window.titleVisibility = NSWindowTitleHidden;
        window.titlebarAppearsTransparent = YES;
        window.titlebarSeparatorStyle = NSTitlebarSeparatorStyleNone;
        // 背景直接延展到透明标题栏下。仅给操作区预留安全距离，避免窄窗下镜像题干。
        NSView *host = [[NSView alloc] initWithFrame:window.contentView.bounds];
        window.contentView = host;
        host.clipsToBounds = YES;
        CGFloat top = MAX(0, NSHeight(host.bounds) - NSMaxY(window.contentLayoutRect));
        NSString *source = [NSString stringWithFormat:
            @"(()=>{const s=document.createElement('style');s.textContent='"
            @":root{--window-inset:%.1fpx}#viewport{padding-top:var(--window-inset)}"
            @"header{top:var(--window-inset)!important}header:before{top:calc(-1 * var(--window-inset))}"
            @"dialog[open]{max-height:calc(100dvh - var(--window-inset) - 20px)}"
            @"';document.head.appendChild(s);window.layoutGlass?.();})();", top];
        [webView.configuration.userContentController addUserScript:[[WKUserScript alloc] initWithSource:source
            injectionTime:WKUserScriptInjectionTimeAtDocumentEnd forMainFrameOnly:YES]];
        NSNotificationCenter *events = NSNotificationCenter.defaultCenter;
        [events addObserver:self selector:@selector(updateLayout:) name:NSWindowDidResizeNotification object:window];
        [events addObserver:self selector:@selector(updateLayout:) name:NSWindowDidChangeOcclusionStateNotification object:window];
        [events addObserver:self selector:@selector(updateInset:) name:NSWindowDidEnterFullScreenNotification object:window];
        [events addObserver:self selector:@selector(updateInset:) name:NSWindowDidExitFullScreenNotification object:window];
        webView.frame = host.bounds;
        webView.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
        [host addSubview:webView];
        self.nav = [[SCUTBar alloc] initForTools:NO target:self action:@selector(pressed:)];
        self.tools = [[SCUTBar alloc] initForTools:YES target:self action:@selector(pressed:)];
        [host addSubview:self.nav];
        [host addSubview:self.tools];
    }
#endif
    return self;
}

// 系统可能暂停后台网页的布局通知，窗口重新出现或变窄时主动同步。
- (void)updateLayout:(NSNotification *)notification {
    NSWindow *window = notification.object;
    if (NSWidth(window.contentView.bounds) < 950) [self hide];
    [self.webView evaluateJavaScript:@"window.layoutGlass?.()" completionHandler:nil];
}

- (void)updateInset:(NSNotification *)notification {
    NSWindow *window = notification.object;
    CGFloat top = MAX(0, NSHeight(window.contentView.bounds) - NSMaxY(window.contentLayoutRect));
    [self.webView callAsyncJavaScript:@"document.documentElement.style.setProperty('--window-inset',top+'px');window.layoutGlass?.()"
                          arguments:@{@"top":@(top)} inFrame:nil inContentWorld:WKContentWorld.pageWorld
                  completionHandler:nil];
}

- (void)hide {
    self.nav.hidden = YES;
    self.tools.hidden = YES;
}

- (void)synchronize:(NSDictionary *)layout {
#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 260000
    if (@available(macOS 26.0, *)) {
        NSArray *size = layout[@"viewport"];
        if (![layout[@"visible"] isKindOfClass:NSNumber.class] || ![layout[@"visible"] boolValue] ||
            ![layout[@"dark"] isKindOfClass:NSNumber.class] || ![layout[@"tab"] isKindOfClass:NSNumber.class] ||
            !validNumbers(size, 2) || !validNumbers(layout[@"nav"], 4) || !validNumbers(layout[@"tools"], 4)) {
            [self hide];
            return;
        }
        NSSize viewport = NSMakeSize([size[0] doubleValue], [size[1] doubleValue]);
        NSInteger tab = [layout[@"tab"] integerValue];
        if (viewport.width <= 0 || viewport.height <= 0 || tab < 0 || tab >= 4) { [self hide]; return; }
        NSSize bounds = self.webView.bounds.size;
        NSRect nav = nativeRect(layout[@"nav"], viewport, bounds);
        NSRect tools = nativeRect(layout[@"tools"], viewport, bounds);
        BOOL dark = [layout[@"dark"] boolValue];
        [(SCUTBar *)self.nav applyFrame:nav dark:dark tab:tab];
        [(SCUTBar *)self.tools applyFrame:tools dark:dark tab:tab];
    }
#endif
}

- (void)pressed:(NSButton *)sender {
    if (!self.webView || self.nav.hidden) return;
    NSArray *keys = @[@"practice", @"wrong", @"star", @"history", @"theme", @"settings"];
    if (sender.tag < 0 || sender.tag >= (NSInteger)keys.count) return;
    // 只传递固定动作名，页面仍负责检查状态并完成实际操作。
    [self.webView callAsyncJavaScript:@"if (typeof window.glassAction === 'function') window.glassAction(action)"
                          arguments:@{@"action":keys[sender.tag]} inFrame:nil inContentWorld:WKContentWorld.pageWorld
                  completionHandler:nil];
}
@end
