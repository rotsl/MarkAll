// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

#import <AppKit/AppKit.h>

extern char *ma_request(const char *);
extern void ma_free(char *);

static id request(NSDictionary *message) {
    NSData *data = [NSJSONSerialization dataWithJSONObject:message options:0 error:nil];
    if (!data) return nil;
    NSString *json = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
    char *raw = ma_request(json.UTF8String);
    if (!raw) return nil;
    NSData *result = [NSData dataWithBytesNoCopy:raw length:strlen(raw) freeWhenDone:NO];
    id model = [NSJSONSerialization JSONObjectWithData:result options:0 error:nil];
    ma_free(raw);
    return model;
}

static NSColor *green(void) { return [NSColor colorWithSRGBRed:.04 green:.48 blue:.32 alpha:1]; }
static NSString *example(void) {
    return @"# The shape of decay\n> FIELD NOTES    /    01\n\n"
           @"How fast does a sample lose **half its mass**?\n\n"
           @"~~~slider\nk: 0.05..0.5 step 0.01\n~~~\n\n"
           @"~~~computed\nhalf_life = ln(2) / k\n~~~\n\n"
           @"~~~plot\ntitle: Mass remaining  /  %\nfunction: 100 * exp(-k*x)\ndomain: [0, 50]\nrange: [0, 100]\n~~~\n\n"
           @"## Try it\nMove k to the right. The curve falls sooner and the half-life gets shorter.";
}

static NSFont *mono(CGFloat size) { return [NSFont monospacedSystemFontOfSize:size weight:NSFontWeightRegular]; }
static NSTextField *label(NSString *title, CGFloat size) {
    NSTextField *v = [NSTextField labelWithString:title];
    v.font = [NSFont systemFontOfSize:size weight:NSFontWeightSemibold];
    v.textColor = NSColor.secondaryLabelColor;
    v.lineBreakMode = NSLineBreakByTruncatingMiddle;
    return v;
}
static NSStackView *row(NSArray *views) {
    NSStackView *v = [NSStackView stackViewWithViews:views];
    v.spacing = 12;
    v.alignment = NSLayoutAttributeCenterY;
    return v;
}
static void pin(NSView *child, NSView *parent, CGFloat inset) {
    child.translatesAutoresizingMaskIntoConstraints = NO;
    [parent addSubview:child];
    [NSLayoutConstraint activateConstraints:@[
        [child.topAnchor constraintEqualToAnchor:parent.topAnchor constant:inset],
        [child.leadingAnchor constraintEqualToAnchor:parent.leadingAnchor constant:inset],
        [child.bottomAnchor constraintEqualToAnchor:parent.bottomAnchor constant:-inset],
        [child.trailingAnchor constraintEqualToAnchor:parent.trailingAnchor constant:-inset]
    ]];
}
static NSScrollView *pane(NSTextView *text, BOOL editable) {
    NSScrollView *scroll = [NSScrollView new];
    scroll.hasVerticalScroller = YES;
    scroll.autohidesScrollers = YES;
    text.editable = editable;
    text.richText = !editable;
    text.allowsUndo = editable;
    text.automaticQuoteSubstitutionEnabled = NO;
    text.automaticDashSubstitutionEnabled = NO;
    text.automaticTextReplacementEnabled = NO;
    text.automaticLinkDetectionEnabled = NO;
    text.usesFindBar = YES;
    text.font = mono(14);
    if(editable){
        text.backgroundColor=[NSColor colorWithSRGBRed:.065 green:.13 blue:.125 alpha:1];
        text.textColor=[NSColor colorWithSRGBRed:.86 green:.95 blue:.91 alpha:1];
        text.insertionPointColor=[NSColor colorWithSRGBRed:.45 green:1 blue:.69 alpha:1];
        text.selectedTextAttributes=@{NSBackgroundColorAttributeName:green(),NSForegroundColorAttributeName:NSColor.whiteColor};
        NSMutableParagraphStyle *paragraph=[NSMutableParagraphStyle new];
        paragraph.lineSpacing=4;
        text.defaultParagraphStyle=paragraph;
    }
    text.textContainerInset = NSMakeSize(18,20);
    text.minSize = NSMakeSize(0,0);
    text.maxSize = NSMakeSize(CGFLOAT_MAX,CGFLOAT_MAX);
    text.verticallyResizable = YES;
    text.horizontallyResizable = NO;
    text.autoresizingMask = NSViewWidthSizable;
    text.textContainer.containerSize = NSMakeSize(scroll.contentSize.width,CGFLOAT_MAX);
    text.textContainer.widthTracksTextView = YES;
    text.accessibilityLabel = editable ? @"Source" : @"Live preview";
    scroll.documentView = text;
    return scroll;
}

// Draw into a software bitmap. The window server handles normal display compositing.
static NSImage *chart(NSDictionary *plot, CGFloat w) {
    CGFloat h = 176;
    NSBitmapImageRep *rep = [[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL
        pixelsWide:w*2 pixelsHigh:h*2 bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES
        isPlanar:NO colorSpaceName:NSCalibratedRGBColorSpace bytesPerRow:0 bitsPerPixel:0];
    rep.size = NSMakeSize(w,h);
    [NSGraphicsContext saveGraphicsState];
    NSGraphicsContext.currentContext = [NSGraphicsContext graphicsContextWithBitmapImageRep:rep];
    [[NSColor colorWithSRGBRed:.94 green:.97 blue:.95 alpha:1] setFill];
    NSRectFill(NSMakeRect(0,0,w,h));
    CGFloat left=48, width=w-64;
    NSDictionary *style = @{NSFontAttributeName:mono(10),NSForegroundColorAttributeName:NSColor.darkGrayColor};
    double min=[plot[@"min"] doubleValue],max=[plot[@"max"] doubleValue];
    for(int i=0;i<=4;i++){
        CGFloat y=26+i*34;
        [[green() colorWithAlphaComponent:.17] setStroke];
        [NSBezierPath strokeLineFromPoint:NSMakePoint(left,y) toPoint:NSMakePoint(w-16,y)];
        [[NSString stringWithFormat:@"%.3g",min+(max-min)*i/4] drawAtPoint:NSMakePoint(5,y-6) withAttributes:style];
    }
    [[NSString stringWithFormat:@"%.4g",[plot[@"lo"] doubleValue]] drawAtPoint:NSMakePoint(left,6) withAttributes:style];
    [[NSString stringWithFormat:@"%.4g",[plot[@"hi"] doubleValue]] drawAtPoint:NSMakePoint(w-43,6) withAttributes:style];
    NSRectClip(NSMakeRect(left,25,width,138));
    NSBezierPath *curve = [NSBezierPath bezierPath];
    curve.lineWidth = 2;
    NSArray *ys = plot[@"ys"];
    BOOL pen = NO;
    for(NSUInteger i=0;i<ys.count;i++){
        if(ys[i]==NSNull.null){pen=NO;continue;}
        double v=([ys[i] doubleValue]-min)/(max-min);
        if(!isfinite(v)){pen=NO;continue;}
        NSPoint p=NSMakePoint(left+width*i/(ys.count-1),26+136*fmax(-2,fmin(3,v)));
        if(pen) [curve lineToPoint:p]; else [curve moveToPoint:p];
        pen=YES;
    }
    [green() setStroke];
    [curve stroke];
    [NSGraphicsContext restoreGraphicsState];
    NSImage *image=[[NSImage alloc] initWithSize:rep.size];
    [image addRepresentation:rep];
    image.accessibilityDescription = plot[@"text"];
    return image;
}

@interface Dial : NSSlider
@property NSUInteger page;
@property double increment;
@property(copy) NSString *variable;
@property(strong) NSTextField *readout;
@end
@implementation Dial
@end

@interface Studio : NSObject <NSApplicationDelegate,NSWindowDelegate,NSTextViewDelegate,NSTableViewDataSource,NSTableViewDelegate,NSSearchFieldDelegate>
@property(strong) NSWindow *window;
@property(strong) NSTextView *source,*preview;
@property(strong) NSTextField *status,*name;
@property(strong) NSStackView *controls;
@property(strong) NSTableView *files;
@property(strong) NSSearchField *search;
@property(strong) NSURL *folder,*file;
@property(strong) NSData *saved;
@property(copy) NSArray<NSString *> *all,*filtered;
@property(strong) NSMutableDictionary *values;
@property(strong) NSTimer *timer;
@property(strong) dispatch_queue_t queue;
@property NSUInteger revision, scan;
@property CGFloat lastWidth;
@property(strong) NSArray *slices;
@property(strong) NSMutableArray<NSNumber *> *lengths;
@property(strong) NSMutableIndexSet *changed;
@property(strong) NSScrollView *controlScroll;
@property BOOL dirty, pending, running;
@property(copy) NSString *initial;
@end

@implementation Studio
- (NSButton *)button:(NSString *)name action:(SEL)action {
    NSButton *b = [NSButton buttonWithTitle:name target:self action:action];
    b.bezelStyle=NSBezelStyleAutomatic;
    b.contentTintColor=green();
    return b;
}
- (void)menu {
    NSMenu *menu=[NSMenu new];
    for(NSArray *group in @[
        @[@"MarkAll",@[@"About MarkAll",@"orderFrontStandardAboutPanel:",@""],@[@"Fund Me",@"fund:",@""],@[@"Quit MarkAll",@"terminate:",@"q"]],
        @[@"File",@[@"New",@"newFile:",@"n"],@[@"Open…",@"open:",@"o"],@[@"Open workspace…",@"folderPicker:",@"O"],@[@"Copy Examples…",@"copyExamples:",@""],@[@"Save",@"save:",@"s"],@[@"Save As…",@"saveAs:",@"S"],@[@"Print Preview…",@"printPreview:",@"p"],@[@"Close",@"performClose:",@"w"]],
        @[@"Edit",@[@"Undo",@"undo:",@"z"],@[@"Redo",@"redo:",@"Z"],@[@"Cut",@"cut:",@"x"],@[@"Copy",@"copy:",@"c"],@[@"Paste",@"paste:",@"v"],@[@"Select All",@"selectAll:",@"a"],@[@"Find and Replace",@"find:",@"f"]]
    ]){
        NSMenuItem *item=[menu addItemWithTitle:group[0] action:NULL keyEquivalent:@""];
        NSMenu *sub=[[NSMenu alloc] initWithTitle:group[0]];
        item.submenu=sub;
        for(NSUInteger i=1;i<group.count;i++){
            NSArray *cmd=group[i];
            SEL action=NSSelectorFromString(cmd[1]);
            NSMenuItem *entry=[sub addItemWithTitle:cmd[0] action:action keyEquivalent:cmd[2]];
            if([self respondsToSelector:action]) entry.target=self;
        }
    }
    NSApp.mainMenu=menu;
}

- (void)setup {
    self.changed=[NSMutableIndexSet new];
    self.queue=dispatch_queue_create("com.rotsl.markall.local",DISPATCH_QUEUE_SERIAL);
    [self menu];
    self.window=[[NSWindow alloc] initWithContentRect:NSMakeRect(0,0,1220,786)
        styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskResizable|NSWindowStyleMaskClosable|NSWindowStyleMaskMiniaturizable backing:NSBackingStoreBuffered defer:NO];
    self.window.releasedWhenClosed=NO;
    self.window.minSize=NSMakeSize(940,550);
    self.window.delegate=self;
    self.window.titlebarAppearsTransparent=YES;
    self.window.title=@"MarkAll";
    self.source=[NSTextView new];
    self.preview=[NSTextView new];
    self.source.delegate=self;
    self.preview.delegate=self;
    self.name=label(@"Untitled",14);
    self.status=label(@"Local",11);
    self.status.font=mono(11);
    NSTextField *brand=label(@"MarkAll",24);
    brand.textColor=green();
    NSStackView *top=row(@[brand,[self button:@"Workspace" action:@selector(folderPicker:)],
        [self button:@"Open" action:@selector(open:)],[self button:@"Example" action:@selector(exampleFile:)],self.name,[NSView new],
        [self button:@"Save" action:@selector(save:)],[self button:@"♡  Fund Me" action:@selector(fund:)]]);
    self.search=[NSSearchField new];
    self.search.placeholderString=@"Filter files";
    self.search.delegate=self;
    self.files=[NSTableView new];
    self.files.headerView=nil;
    self.files.backgroundColor=NSColor.controlBackgroundColor;
    self.files.rowHeight=30;
    self.files.dataSource=self;
    self.files.delegate=self;
    self.files.target=self;
    self.files.action=@selector(selected:);
    self.files.style=NSTableViewStyleInset;
    NSTableColumn *column=[[NSTableColumn alloc] initWithIdentifier:@"workspace"];
    column.width=176;
    [self.files addTableColumn:column];
    NSScrollView *list=[NSScrollView new];
    list.hasVerticalScroller=YES;
    list.documentView=self.files;
    NSStackView *side=[NSStackView stackViewWithViews:@[label(@"WORKSPACE",11),self.search,list]];
    side.orientation=NSUserInterfaceLayoutOrientationVertical;
    side.alignment=NSLayoutAttributeLeading;
    [side.widthAnchor constraintEqualToConstant:202].active=YES;
    [list.widthAnchor constraintEqualToAnchor:side.widthAnchor].active=YES;
    [self.search.widthAnchor constraintEqualToAnchor:side.widthAnchor].active=YES;
    NSSplitView *split=[NSSplitView new];
    split.vertical=YES;
    split.dividerStyle=NSSplitViewDividerStyleThin;
    split.autosaveName=@"MarkAllRustEditor";
    for(NSTextView *text in @[self.source,self.preview]){
        NSScrollView *scroll=pane(text,text==self.source);
        NSStackView *view=[NSStackView stackViewWithViews:@[label(text==self.source?@"SOURCE":@"LIVE PREVIEW",11),scroll]];
        view.orientation=NSUserInterfaceLayoutOrientationVertical;
        view.alignment=NSLayoutAttributeLeading;
        [scroll.widthAnchor constraintEqualToAnchor:view.widthAnchor].active=YES;
        [view.widthAnchor constraintGreaterThanOrEqualToConstant:260].active=YES;
        [split addArrangedSubview:view];
    }
    NSStackView *middle=row(@[side,split]);
    [split.widthAnchor constraintEqualToAnchor:middle.widthAnchor constant:-214].active=YES;
    [side.heightAnchor constraintEqualToAnchor:middle.heightAnchor].active=YES;
    [split.heightAnchor constraintEqualToAnchor:middle.heightAnchor].active=YES;
    self.controls=[NSStackView new];
    self.controls.orientation=NSUserInterfaceLayoutOrientationHorizontal;
    self.controls.alignment=NSLayoutAttributeCenterY;
    self.controls.spacing=28;
    self.controlScroll=[NSScrollView new];
    self.controlScroll.hasHorizontalScroller=YES;
    self.controlScroll.autohidesScrollers=YES;
    self.controlScroll.drawsBackground=NO;
    self.controlScroll.documentView=self.controls;
    self.controlScroll.hasVerticalScroller=NO;
    [self.controlScroll.heightAnchor constraintEqualToConstant:46].active=YES;
    NSStackView *stack=[NSStackView stackViewWithViews:@[top,middle,self.controlScroll,self.status]];
    stack.orientation=NSUserInterfaceLayoutOrientationVertical;
    stack.alignment=NSLayoutAttributeLeading;
    stack.spacing=16;
    for(NSView *v in @[top,middle,self.controlScroll]) [v.widthAnchor constraintEqualToAnchor:stack.widthAnchor].active=YES;
    pin(stack,self.window.contentView,18);
    for(NSStackView *group in @[stack,top,middle,side]){
        for(NSView *view in group.arrangedSubviews) [group setVisibilityPriority:NSStackViewVisibilityPriorityMustHold forView:view];
    }
    [self.window center];
    NSClipView *clip=self.source.enclosingScrollView.contentView;
    clip.postsBoundsChangedNotifications=YES;
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(scrolled:) name:NSViewBoundsDidChangeNotification object:clip];
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(resized:) name:NSSplitViewDidResizeSubviewsNotification object:split];
    [self.window.contentView layoutSubtreeIfNeeded];
    [split setPosition:split.bounds.size.width/2 ofDividerAtIndex:0];
    [self load:@"" file:nil];
    if(self.initial.length){
        NSURL *url=[NSURL fileURLWithPath:self.initial];
        if(url.hasDirectoryPath) [self scanFolder:url]; else [self read:url.URLByResolvingSymlinksInPath];
    }
}
- (void)applicationDidFinishLaunching:(NSNotification *)note {
    [self setup];
    [self.window makeKeyAndOrderFront:nil];
    [NSApp activate];
}
- (BOOL)application:(NSApplication *)app openFile:(NSString *)filename {
    if(!self.window){self.initial=filename;return YES;}
    NSURL *url=[NSURL fileURLWithPath:filename].URLByResolvingSymlinksInPath;
    if(url.hasDirectoryPath) [self scanFolder:url]; else [self read:url];
    return YES;
}
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender {return YES;}
- (void)fund:(id)sender {
    [NSWorkspace.sharedWorkspace openURL:[NSURL URLWithString:@"https://github.com/sponsors/rotsl"]];
}
- (void)find:(id)sender {
    [self.window makeFirstResponder:self.source];
    NSMenuItem *item=[NSMenuItem new];
    item.tag=NSTextFinderActionShowReplaceInterface;
    [self.source performFindPanelAction:item];
}
- (void)printPreview:(id)sender { [self.preview print:sender]; }
- (BOOL)textView:(NSTextView *)textView clickedOnLink:(id)link atIndex:(NSUInteger)i { return YES; }


- (void)scanFolder:(NSURL *)url {
    self.folder=url.URLByResolvingSymlinksInPath;
    self.all=@[];
    [self filter];
    NSUInteger token=++self.scan;
    dispatch_async(self.queue,^{
        NSArray *paths=request(@{@"folder":url.path});
        dispatch_async(dispatch_get_main_queue(),^{
            if(token==self.scan){self.all=paths;[self filter];}
        });
    });
}
- (void)filter {
    NSString *term=self.search.stringValue;
    self.filtered=term.length?[self.all filteredArrayUsingPredicate:[NSPredicate predicateWithBlock:^BOOL(NSString *s, NSDictionary *unused){
        return [s localizedCaseInsensitiveContainsString:term];
    }]]:self.all;
    [self.files reloadData];
}
- (void)controlTextDidChange:(NSNotification *)notification { [self filter]; }
- (NSInteger)numberOfRowsInTableView:(NSTableView *)table {return self.filtered.count;}
- (NSView *)tableView:(NSTableView *)table viewForTableColumn:(NSTableColumn *)column row:(NSInteger)i {
    NSString *path=self.filtered[i];
    NSTextField *v=label(path,13);
    v.textColor=NSColor.labelColor;
    v.toolTip=path;
    return v;
}
- (void)selected:(id)sender {
    NSInteger index=self.files.selectedRow;
    if(index<0 || index>=self.filtered.count) return;
    NSURL *target=[self.folder URLByAppendingPathComponent:self.filtered[index]].URLByResolvingSymlinksInPath;
    if([target.path hasPrefix:[self.folder.path stringByAppendingString:@"/"]]) [self read:target];
}
- (void)copyExamples:(id)sender {
    NSOpenPanel *panel=NSOpenPanel.openPanel;
    panel.canChooseFiles=NO;
    panel.canChooseDirectories=YES;
    panel.prompt=@"Copy Examples";
    if(panel.runModal!=NSModalResponseOK)return;
    NSURL *folder=[panel.URL URLByAppendingPathComponent:@"MarkAll Examples" isDirectory:YES];
    NSDictionary *result=request(@{@"copyExamples":folder.path});
    if([result[@"ok"] boolValue]){
        self.search.stringValue=@"";
        [self scanFolder:folder];
        [self read:[folder URLByAppendingPathComponent:@"00 Start here.ma"]];
    }else{
        NSAlert *alert=[NSAlert new];
        alert.messageText=@"Could not create MarkAll Examples";
        alert.informativeText=result[@"error"]?:@"Choose a writable folder.";
        [alert runModal];
    }
}
- (void)folderPicker:(id)sender {
    NSOpenPanel *panel=NSOpenPanel.openPanel;
    panel.canChooseFiles=NO;
    panel.canChooseDirectories=YES;
    if(panel.runModal==NSModalResponseOK) [self scanFolder:panel.URL];
}
- (void)open:(id)sender {
    NSOpenPanel *panel=NSOpenPanel.openPanel;
    if(panel.runModal==NSModalResponseOK) [self read:panel.URL.URLByResolvingSymlinksInPath];
}
- (void)load:(NSString *)text file:(NSURL *)file {
    self.file=file;
    self.saved=[text dataUsingEncoding:NSUTF8StringEncoding];
    self.values=[NSMutableDictionary new];
    self.source.string=text;
    [self.preview scrollRangeToVisible:NSMakeRange(0,0)];
    [self.source.undoManager removeAllActions];
    [self highlight];
    [self.source scrollRangeToVisible:NSMakeRange(0,0)];
    self.name.stringValue=file.lastPathComponent?:@"Untitled";
    self.window.documentEdited=self.dirty=NO;
    [self schedule];
    [self.window makeFirstResponder:self.source];
}
- (void)read:(NSURL *)url {
    if([self.file isEqual:url]||![self confirm])return;
    NSError *error=nil;
    NSData *data=[NSData dataWithContentsOfURL:url options:0 error:&error];
    NSString *text=data?[[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding]:nil;
    if(!text){
        [NSApp presentError:error?:[NSError errorWithDomain:NSCocoaErrorDomain code:NSFileReadInapplicableStringEncodingError userInfo:nil]];
        return;
    }
    [self load:text file:url];
    self.saved=data;
    if(!self.folder || ![url.path hasPrefix:[self.folder.path stringByAppendingString:@"/"]])
        [self scanFolder:url.URLByDeletingLastPathComponent];
}
- (void)exampleFile:(id)sender {
    if(![self confirm])return;
    [self load:example() file:nil];
    self.window.documentEdited=self.dirty=YES;
}
- (void)newFile:(id)sender {if([self confirm])[self load:@"" file:nil];}
- (BOOL)write:(NSURL *)target {
    if(!target){
        NSSavePanel *panel=NSSavePanel.savePanel;
        panel.nameFieldStringValue=self.file.lastPathComponent?:@"Untitled.ma";
        if(panel.runModal!=NSModalResponseOK) return NO;
        target=panel.URL.URLByResolvingSymlinksInPath;
    }
    NSData *bytes=[self.source.string dataUsingEncoding:NSUTF8StringEncoding];
    NSError *coordError=nil;
    __block NSError *error=nil;
    __block BOOL written=NO;
    [[[NSFileCoordinator alloc] initWithFilePresenter:nil] coordinateWritingItemAtURL:target options:NSFileCoordinatorWritingForReplacing error:&coordError byAccessor:^(NSURL *dest){
        if([target isEqual:self.file] && ![[NSData dataWithContentsOfURL:dest] isEqual:self.saved]){
            error=[NSError errorWithDomain:NSCocoaErrorDomain code:NSFileWriteFileExistsError userInfo:@{NSLocalizedDescriptionKey:@"The file changed on disk. Use Save As to keep your edits in another file."}];
            return;
        }
        written=[bytes writeToURL:dest options:NSDataWritingAtomic error:&error];
    }];
    if(!written){ if(error||coordError)[NSApp presentError:error?:coordError];return NO;}
    self.file=target;
    self.saved=bytes;
    self.window.documentEdited=self.dirty=NO;
    self.name.stringValue=target.lastPathComponent;
    [self scanFolder:self.folder?:target.URLByDeletingLastPathComponent];
    return YES;
}
- (void)save:(id)sender {[self write:self.file];}
- (void)saveAs:(id)sender {[self write:nil];}
- (BOOL)confirm {
    if(!self.dirty)return YES;
    NSAlert *prompt=[NSAlert new];
    prompt.messageText=@"Save your changes?";
    prompt.informativeText=self.name.stringValue;
    [prompt addButtonWithTitle:@"Save"];
    [prompt addButtonWithTitle:@"Cancel"];
    [prompt addButtonWithTitle:@"Discard"];
    NSModalResponse choice=prompt.runModal;
    return choice==NSAlertThirdButtonReturn || (choice==NSAlertFirstButtonReturn && [self write:self.file]);
}
- (BOOL)windowShouldClose:(NSWindow *)sender {return [self confirm];}
- (NSApplicationTerminateReply)applicationShouldTerminate:(NSApplication *)app {
    return !self.window.visible || [self confirm]?NSTerminateNow:NSTerminateCancel;
}
- (void)scrolled:(NSNotification *)notification {
    [NSObject cancelPreviousPerformRequestsWithTarget:self selector:@selector(highlight) object:nil];
    [self performSelector:@selector(highlight) withObject:nil afterDelay:.04];
}
- (void)highlight {
    NSString *s=self.source.string;
    NSLayoutManager *layout=self.source.layoutManager;
    NSRange range=[self.source visibleRect].size.height>0 ?
        [layout characterRangeForGlyphRange:[layout glyphRangeForBoundingRect:self.source.visibleRect inTextContainer:self.source.textContainer] actualGlyphRange:NULL]
        : NSMakeRange(0,MIN(4096,s.length));
    range=[s lineRangeForRange:range];
    [layout removeTemporaryAttribute:NSForegroundColorAttributeName forCharacterRange:range];
    [s enumerateSubstringsInRange:range options:NSStringEnumerationByLines usingBlock:^(NSString *line,NSRange span,NSRange enclosing,BOOL *stop){
        NSColor *tint=nil;
        if([line hasPrefix:@"#"])tint=[NSColor colorWithSRGBRed:.49 green:.99 blue:.71 alpha:1];
        if([line hasPrefix:@">"]||[line hasPrefix:@"~~~"]||[line hasPrefix:@"```"])tint=[NSColor colorWithSRGBRed:.99 green:.77 blue:.46 alpha:1];
        if(tint)[layout addTemporaryAttribute:NSForegroundColorAttributeName value:tint forCharacterRange:span];
    }];
}
- (void)textDidChange:(NSNotification *)note {
    if(note.object!=self.source)return;
    [self highlight];
    self.window.documentEdited=self.dirty=YES;
    self.values=[NSMutableDictionary new];
    [self schedule];
}

- (void)resized:(NSNotification *)event {
    CGFloat width=self.preview.bounds.size.width;
    if(fabs(self.lastWidth-width)<1)return;
    self.lastWidth=width;
    if(self.window.visible && self.slices) [self schedule];
}
- (void)schedule {
    self.revision++;
    self.slices=nil;
    [self.changed removeAllIndexes];
    [self.timer invalidate];
    self.timer=[NSTimer scheduledTimerWithTimeInterval:.07 repeats:NO block:^(NSTimer *t){ [self refresh:YES]; }];
}
- (void)refresh:(BOOL)rebuild {
    if(self.running){self.pending|=rebuild;return;}
    if(!rebuild && (!self.slices || !self.changed.count))return;
    self.running=YES;
    NSUInteger token=self.revision;
    NSUInteger page=self.changed.firstIndex;
    NSDictionary *payload=rebuild ? @{@"source":[self.source.string copy],@"values":[self.values copy]}
        : @{@"source":self.slices[page],@"values":@{@"0":self.values[@(page).stringValue]}};
    dispatch_async(self.queue,^{
        NSDictionary *model=request(payload);
        dispatch_async(dispatch_get_main_queue(),^{
            self.running=NO;
            if(self.revision!=token){
                BOOL again=rebuild||self.pending;
                self.pending=NO;
                [self refresh:again];
            }else if(model) {
                if(rebuild) {
                    [self.changed removeAllIndexes];
                    [self display:model page:NSNotFound];
                }else{
                    [self.changed removeIndex:page];
                    [self display:model page:page];
                    if(self.changed.count)[self refresh:NO];
                }
            }
            else self.status.stringValue=@"Preview unavailable. Your source is unchanged.";
        });
    });
}
- (void)moved:(Dial *)dial {
    if(!self.slices || dial.page>=self.slices.count)return;
    [self.changed addIndex:dial.page];
    double value=dial.minValue+round((dial.doubleValue-dial.minValue)/dial.increment)*dial.increment;
    dial.doubleValue=value;
    dial.readout.stringValue=[NSString stringWithFormat:@"%.6g",dial.doubleValue];
    NSString *key=@(dial.page).stringValue;
    NSMutableDictionary *page=[self.values[key] mutableCopy]?:[NSMutableDictionary new];
    page[dial.variable]=@(dial.doubleValue);
    self.values[key]=page;
    self.revision++;
    [self refresh:NO];
}
- (void)addDial:(NSDictionary *)spec page:(NSUInteger)index {
    Dial *dial=[Dial new];
    dial.variable=spec[@"name"];
    dial.page=index;
    dial.minValue=[spec[@"min"] doubleValue];
    dial.maxValue=[spec[@"max"] doubleValue];
    dial.increment=[spec[@"step"] doubleValue];
    dial.doubleValue=[spec[@"value"] doubleValue];
    dial.continuous=YES;
    dial.target=self;
    dial.action=@selector(moved:);
    NSString *title=[NSString stringWithFormat:@"Page %lu    /    %@",index+1,dial.variable];
    dial.accessibilityLabel=title;
    dial.readout=label([NSString stringWithFormat:@"%.6g",dial.doubleValue],12);
    dial.readout.font=mono(12);
    [dial.widthAnchor constraintEqualToConstant:260].active=YES;
    [self.controls addArrangedSubview:row(@[label(title,12),dial,dial.readout])];
}
- (void)display:(NSDictionary *)model page:(NSUInteger)selected {
    BOOL rebuild=selected==NSNotFound;
    if(rebuild){
        self.slices=model[@"slices"];
        self.lengths=[NSMutableArray new];
    }
    if(rebuild) for(NSView *v in self.controls.arrangedSubviews.copy)[v removeFromSuperview];
    NSMutableAttributedString *output=[NSMutableAttributedString new];
    NSAttributedStringMarkdownParsingOptions *options=[NSAttributedStringMarkdownParsingOptions new];
    options.interpretedSyntax=NSAttributedStringMarkdownInterpretedSyntaxInlineOnlyPreservingWhitespace;
    NSUInteger index=rebuild?0:selected;
    for(NSDictionary *page in model[@"pages"]){
        NSUInteger pageStart=output.length;
        if(rebuild)for(NSDictionary *dial in page[@"controls"])[self addDial:dial page:index];
        if(index++)[output appendAttributedString:[[NSAttributedString alloc] initWithString:[NSString stringWithFormat:@"\n—    %02lu\n\n",index] attributes:@{NSForegroundColorAttributeName:green(),NSFontAttributeName:mono(13)}]];
        for(NSDictionary *block in page[@"blocks"]){
            NSString *kind=block[@"kind"], *s=block[@"text"];
            NSFont *font=[NSFont systemFontOfSize:16];
            NSColor *ink=NSColor.textColor;
            if([kind isEqual:@"title"])font=[NSFont systemFontOfSize:32 weight:NSFontWeightBold];
            if([kind isEqual:@"heading"])font=[NSFont systemFontOfSize:22 weight:NSFontWeightSemibold];
            if([kind isEqual:@"code"]||[kind isEqual:@"equation"])font=mono(14);
            if([kind isEqual:@"equation"]||[kind isEqual:@"quote"])ink=green();
            NSMutableParagraphStyle *style=[NSMutableParagraphStyle new];
            style.paragraphSpacing=5;
            style.lineSpacing=3;
            NSUInteger start=output.length;
            NSAttributedString *line=nil;
            if([kind isEqual:@"body"] && [s rangeOfCharacterFromSet:[NSCharacterSet characterSetWithCharactersInString:@"*_`"]].location!=NSNotFound && ![s containsString:@"!["])
                line=[[NSAttributedString alloc] initWithMarkdownString:s options:options baseURL:nil error:nil];
            [output appendAttributedString:line?:[[NSAttributedString alloc] initWithString:s]];
            [output.mutableString appendString:@"\n"];
            NSRange span=NSMakeRange(start,output.length-start);
            [output addAttributes:@{NSFontAttributeName:font,NSForegroundColorAttributeName:ink,NSParagraphStyleAttributeName:style} range:span];
            [output removeAttribute:NSLinkAttributeName range:span];
            [output enumerateAttribute:NSInlinePresentationIntentAttributeName inRange:span options:0 usingBlock:^(NSNumber *v,NSRange r,BOOL *stop){
                NSInteger bits=v.integerValue;
                NSFont *f=font;
                if(bits&NSInlinePresentationIntentCode)f=mono(14);
                if(bits&NSInlinePresentationIntentStronglyEmphasized)f=[NSFontManager.sharedFontManager convertFont:f toHaveTrait:NSBoldFontMask];
                if(bits&NSInlinePresentationIntentEmphasized)f=[NSFontManager.sharedFontManager convertFont:f toHaveTrait:NSItalicFontMask];
                if(bits)[output addAttribute:NSFontAttributeName value:f range:r];
            }];
            if([kind isEqual:@"plot"]){
                NSTextAttachment *a=[NSTextAttachment new];
                a.image=chart(block,floor(fmax(180,fmin(750,self.preview.bounds.size.width-52))));
                a.bounds=NSMakeRect(0,0,a.image.size.width,a.image.size.height);
                [output appendAttributedString:[NSAttributedString attributedStringWithAttachment:a]];
                [output.mutableString appendString:@"\n"];
            }
        }
        if(rebuild)[self.lengths addObject:@(output.length-pageStart)];
    }
    if(!output.length && rebuild && ![self.slices.firstObject length]){
        [output appendAttributedString:[[NSAttributedString alloc] initWithString:@"Start writing.\n\n" attributes:@{NSFontAttributeName:[NSFont systemFontOfSize:32 weight:NSFontWeightBold],NSForegroundColorAttributeName:NSColor.labelColor}]];
        [output appendAttributedString:[[NSAttributedString alloc] initWithString:@"Type on the left or open a document with ⌘O.\n\nChoose Example to try a live plot." attributes:@{NSFontAttributeName:[NSFont systemFontOfSize:16],NSForegroundColorAttributeName:NSColor.secondaryLabelColor}]];
    }
    if(!rebuild){
        NSUInteger offset=0;
        for(NSUInteger i=0;i<selected;i++) offset+=self.lengths[i].unsignedIntegerValue;
        NSRange range=NSMakeRange(offset,self.lengths[selected].unsignedIntegerValue);
        [self.preview.textStorage replaceCharactersInRange:range withAttributedString:output];
        self.lengths[selected]=@(output.length);
        return;
    }
    self.controls.frame=NSMakeRect(0,0,self.controls.fittingSize.width,36);
    self.controlScroll.hidden=!self.controls.arrangedSubviews.count;
    [self.controlScroll.contentView scrollToPoint:NSZeroPoint];
    [self.preview.textStorage setAttributedString:output];
    self.status.stringValue=[NSString stringWithFormat:@"%@ words     /     %lu %@     /     Local workspace",model[@"words"],index,index==1?@"page":@"pages"];
}
@end

int ma_start(const char *path, bool smoke) {
    @autoreleasepool {
        NSApplication *app=[NSApplication sharedApplication];
        [app setActivationPolicy:smoke?NSApplicationActivationPolicyProhibited:NSApplicationActivationPolicyRegular];
        __attribute__((objc_precise_lifetime)) Studio *studio=[Studio new];
        studio.initial=[NSString stringWithUTF8String:path];
        app.delegate=studio;
        if(smoke){
            [studio setup];
            NSString *s=example();
            [studio load:s file:nil];
            studio.all=@[@"Decay.ma",@"Experiment.ma",@"Field notes.md"];
            [studio filter];
            studio.name.stringValue=@"Decay.ma";
            [studio display:request(@{@"source":s}) page:NSNotFound];
            [studio.window.contentView layoutSubtreeIfNeeded];
            const char *capture = getenv("MARKALL_TEST_SNAPSHOT");
            if(capture){
                NSView *v=studio.window.contentView;
                NSBitmapImageRep *rep=[v bitmapImageRepForCachingDisplayInRect:v.bounds];
                [NSGraphicsContext saveGraphicsState];
                NSGraphicsContext.currentContext = [NSGraphicsContext graphicsContextWithBitmapImageRep:rep];
                [NSColor.windowBackgroundColor setFill];
                NSRectFill(v.bounds);
                [v displayRectIgnoringOpacity:v.bounds inContext:NSGraphicsContext.currentContext];
                [NSGraphicsContext restoreGraphicsState];
                [[rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:[NSString stringWithUTF8String:capture] atomically:YES];
            }
            BOOL ok=studio.source.bounds.size.width>160 && studio.preview.bounds.size.width>160 && [studio.preview.string containsString:@"half_life = 13.862944"] && studio.controls.arrangedSubviews.count==1;
            NSDictionary *updated=request(@{@"source":s,@"values":@{@"0":@{@"k":@0.1}}});
            [studio display:updated page:0];
            ok=ok && [studio.preview.string containsString:@"half_life = 6.931472"];
            NSString *pair=[NSString stringWithFormat:@"%@\n<!-- pagebreak -->\n%@",s,s];
            [studio display:request(@{@"source":pair}) page:NSNotFound];
            [studio display:updated page:1];
            ok=ok && [studio.preview.string containsString:@"13.862944"] && [studio.preview.string containsString:@"6.931472"];
            printf("AppKit split preview and plot: %s\n",ok?"OK":"FAIL");
            return ok?0:1;
        }
        [app run];
        return 0;
    }
}
