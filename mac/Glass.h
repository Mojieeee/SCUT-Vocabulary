#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

// 旧版系统只用网页导航，不创建原生玻璃或注册相应消息通道。
@interface SCUTGlassOverlay : NSObject
+ (BOOL)available;
- (instancetype)initWithWindow:(NSWindow *)window webView:(WKWebView *)webView;
- (void)synchronize:(NSDictionary *)layout;
- (void)hide;
@end
