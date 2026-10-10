#import "SceneDelegate.h"
#import "AppDelegate.h"

@implementation SceneDelegate

- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)connectionOptions {
  UIWindowScene *windowScene = (UIWindowScene *)scene;
  if (!windowScene) {
    return;
  }
  
  AppDelegate *app = (AppDelegate *)[UIApplication sharedApplication].delegate;
  
  self.window = [[UIWindow alloc] initWithWindowScene:windowScene];
  self.window.rootViewController = app.window.rootViewController;
  app.window = self.window;
  [self.window makeKeyAndVisible];
}

@end