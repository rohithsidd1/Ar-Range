#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>
#import <UIKit/UIKit.h>
#import <objc/runtime.h>

static const NSTimeInterval kHidGap = 0.18;
static const NSTimeInterval kHidBurst = 0.80;
static const NSTimeInterval kDebounce = 0.40;
static const NSUInteger kHidMax = 128;

@interface HardwareScanner : RCTEventEmitter
+ (BOOL)consumeEvent:(UIEvent *)event;
@end

static HardwareScanner *gModule = nil;
static BOOL gCapture = NO;
static NSMutableString *gHid;
static NSTimeInterval gHidStarted = 0;
static NSTimeInterval gHidLast = 0;
static NSTimeInterval gLastEmitAt = 0;
static NSString *gLastEmitCode = @"";
static IMP gOrigSendEvent = NULL;

static void ARResetHid(void) {
  [gHid setString:@""];
  gHidStarted = 0;
  gHidLast = 0;
}

static BOOL ARIsEnter(UIKeyboardHIDUsage code) {
  return code == UIKeyboardHIDUsageKeyboardReturnOrEnter ||
         code == UIKeyboardHIDUsageKeypadEnter ||
         code == UIKeyboardHIDUsageKeyboardTab;
}

static BOOL ARIsScannerBurst(NSString *code, NSTimeInterval now, NSTimeInterval started) {
  if (code.length < 3 || started <= 0) {
    return NO;
  }
  NSTimeInterval span = now - started;
  return (span > 0 && span <= kHidBurst) || code.length >= 8;
}

static void ARWindowSendEvent(id self, SEL _cmd, UIEvent *event) {
  if ([HardwareScanner consumeEvent:event]) {
    return;
  }
  if (gOrigSendEvent) {
    ((void (*)(id, SEL, UIEvent *))gOrigSendEvent)(self, _cmd, event);
  }
}

@implementation HardwareScanner

RCT_EXPORT_MODULE_NO_LOAD(HardwareScanner, HardwareScanner);

+ (void)load {
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    // A misbehaving swizzle must never kill launch: guard the selector and
    // wrap the patch in try/catch. The hidCapture kill-switch (NSUserDefaults,
    // default ON) lets a bad iOS release be worked around without a rebuild.
    @try {
      if (![UIWindow instancesRespondToSelector:@selector(sendEvent:)]) {
        return;
      }
      NSDictionary *defaults = @{@"hidCapture": @YES};
      [[NSUserDefaults standardUserDefaults] registerDefaults:defaults];
      gHid = [NSMutableString string];
      Method method = class_getInstanceMethod([UIWindow class], @selector(sendEvent:));
      if (method) {
        gOrigSendEvent = method_setImplementation(method, (IMP)ARWindowSendEvent);
      }
    } @catch (NSException *e) {
      gOrigSendEvent = NULL;
    }
  });
}

+ (BOOL)requiresMainQueueSetup {
  return YES;
}

- (NSArray<NSString *> *)supportedEvents {
  return @[ @"hardwareScan" ];
}

- (void)startObserving {
  gModule = self;
}

- (void)stopObserving {
  if (gModule == self) {
    gModule = nil;
  }
}

RCT_EXPORT_METHOD(getCapabilities:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  (void)reject;
  resolve(@{
    @"zebra" : @NO,
    @"manufacturer" : @"Apple",
    @"model" : [UIDevice currentDevice].model ?: @"",
  });
}

RCT_EXPORT_METHOD(setCaptureEnabled:(BOOL)enabled)
{
  @try {
    // Prefs kill-switch: when hidCapture is off, never capture HID bursts.
    if (![[NSUserDefaults standardUserDefaults] boolForKey:@"hidCapture"]) {
      gCapture = NO;
      ARResetHid();
      return;
    }
    gCapture = enabled;
    if (!enabled) {
      ARResetHid();
    }
  } @catch (NSException *e) {
    gCapture = NO;
  }
}

RCT_EXPORT_METHOD(setHidCaptureEnabled:(BOOL)enabled)
{
  @try {
    [[NSUserDefaults standardUserDefaults] setBool:enabled forKey:@"hidCapture"];
    if (!enabled) {
      gCapture = NO;
      ARResetHid();
    }
  } @catch (NSException *e) {
  }
}

RCT_EXPORT_METHOD(prepareZebra:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  (void)reject;
  resolve(@NO);
}

+ (void)emit:(NSString *)raw source:(NSString *)source {
  NSString *code =
      [raw stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
  if (code.length == 0) {
    return;
  }
  NSTimeInterval now = [NSDate date].timeIntervalSince1970;
  if ([code isEqualToString:gLastEmitCode] && (now - gLastEmitAt) < kDebounce) {
    return;
  }
  gLastEmitCode = [code copy];
  gLastEmitAt = now;
  HardwareScanner *mod = gModule;
  if (!mod) {
    return;
  }
  [mod sendEventWithName:@"hardwareScan"
                    body:@{
                      @"code" : code,
                      @"source" : source,
                    }];
}

+ (BOOL)consumeEvent:(UIEvent *)event {
  if (!gCapture) {
    return NO;
  }
  @try {
    // Kill-switch checked per burst so a flip takes effect without relaunch.
    if (![[NSUserDefaults standardUserDefaults] boolForKey:@"hidCapture"]) {
      return NO;
    }
  } @catch (NSException *e) {
    return NO;
  }
  if (@available(iOS 13.4, *)) {
    if (event.type != UIEventTypePresses) {
      return NO;
    }
    UIPressesEvent *presses = (UIPressesEvent *)event;
    BOOL handled = NO;
    NSTimeInterval now = [NSDate date].timeIntervalSince1970;
    for (UIPress *press in presses.allPresses) {
      UIKey *key = press.key;
      if (!key) {
        continue;
      }
      if (press.phase != UIPressPhaseBegan && press.phase != UIPressPhaseEnded) {
        continue;
      }
      if (ARIsEnter(key.keyCode)) {
        handled = YES;
        if (press.phase == UIPressPhaseBegan) {
          NSTimeInterval started = gHidStarted;
          NSString *code = [gHid copy];
          ARResetHid();
          if (ARIsScannerBurst(code, now, started)) {
            [self emit:code source:@"hid"];
          }
        }
        continue;
      }
      NSString *chars = key.charactersIgnoringModifiers;
      if (chars.length != 1) {
        continue;
      }
      unichar c = [chars characterAtIndex:0];
      if (c < 32 || c >= 127) {
        continue;
      }
      handled = YES;
      if (press.phase != UIPressPhaseBegan) {
        continue;
      }
      if (gHid.length > 0 && (now - gHidLast) > kHidGap) {
        ARResetHid();
      }
      if (gHid.length == 0) {
        gHidStarted = now;
      }
      if (gHid.length < kHidMax) {
        [gHid appendFormat:@"%C", c];
      }
      gHidLast = now;
    }
    return handled;
  }
  return NO;
}

@end
