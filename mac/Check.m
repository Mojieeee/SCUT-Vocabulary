// 在无窗口的 WebKit 实例中载入成品，测试时不接触用户的练习记录。
#define main applicationMain
#import "App.m"
#undef main

@interface Probe : PracticeApp
@end

@implementation Probe
- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    [self configureView:NSMakeRect(0, 0, 1240, 860) store:WKWebsiteDataStore.nonPersistentDataStore];
    NSString *guard = @"window.__probeErrors=[];window.addEventListener('error',e=>__probeErrors.push(e.message+' @'+e.lineno));window.addEventListener('unhandledrejection',e=>__probeErrors.push(String(e.reason)));";
    WKUserScript *script = [[WKUserScript alloc] initWithSource:guard injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES];
    [self.view.configuration.userContentController addUserScript:script];
    [self.view loadFileURL:self.entry allowingReadAccessToURL:self.entry];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC * 20), dispatch_get_main_queue(), ^{
        fprintf(stderr, "WebKit 页面加载超时\n");
        exit(2);
    });
}

- (void)webView:(WKWebView *)view didFailProvisionalNavigation:(WKNavigation *)nav withError:(NSError *)error {
    fprintf(stderr, "WebKit 错误 %s\n", error.localizedDescription.UTF8String);
    exit(1);
}

- (void)webView:(WKWebView *)view didFinishNavigation:(WKNavigation *)navigation {
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC / 2), dispatch_get_main_queue(), ^{
        NSString *script = @"(()=>{let k='__test';localStorage.setItem(k,'OK');let storage=localStorage.getItem(k);localStorage.removeItem(k);return {buttons:document.querySelectorAll('button').length,body:document.body.innerText.slice(0,280),storage,bridge:typeof window.webkit.messageHandlers.saveJSON.postMessage,errors:window.__probeErrors,overflow:document.documentElement.scrollWidth>window.innerWidth}})()";
        [self.view evaluateJavaScript:script completionHandler:^(id value, NSError *error) {
            if (error) {
                fprintf(stderr, "JavaScript 错误 %s\n", error.localizedDescription.UTF8String);
                exit(1);
            }
            NSData *json = [NSJSONSerialization dataWithJSONObject:value options:NSJSONWritingPrettyPrinted error:nil];
            puts([[NSString alloc] initWithData:json encoding:NSUTF8StringEncoding].UTF8String);
            BOOL ok = [value[@"buttons"] integerValue] > 0 && [value[@"body"] length] > 0 &&
                [value[@"storage"] isEqual:@"OK"] && [value[@"bridge"] isEqual:@"function"] &&
                ![value[@"overflow"] boolValue] && ![value[@"errors"] count];
            exit(ok ? 0 : 1);
        }];
    });
}
@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (argc != 2) return 2;
        [NSApplication sharedApplication];
        [NSApp setActivationPolicy:NSApplicationActivationPolicyProhibited];
        __attribute__((objc_precise_lifetime)) Probe *probe = [Probe new];
        probe.entry = [NSURL fileURLWithPath:@(argv[1])].absoluteURL;
        NSApp.delegate = probe;
        [NSApp run];
    }
    return 0;
}
