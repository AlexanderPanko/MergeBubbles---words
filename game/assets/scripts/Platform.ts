import { native, sys } from 'cc';

interface AdProvider {
    readonly enabled:boolean;
    pending():string|null;
    ack(id:string):void;
    prepare?():void;
    ad(token:number,reward:boolean):void;
}
type Host = typeof globalThis & {
    oceanPlatform?:AdProvider;
    oceanBack?:()=>void;
    oceanAd?:(token:number,status:number)=>void;
};
const host=globalThis as Host;
const activity='com/cocos/game/AppActivity';
const android:AdProvider={
    get enabled(){return !!native.reflection.callStaticMethod(activity,'adsEnabled','()Z');},
    pending:()=>native.reflection.callStaticMethod(activity,'pendingReward','()Ljava/lang/String;') as string,
    ack:id=>native.reflection.callStaticMethod(activity,'ackReward','(Ljava/lang/String;)V',id),
    prepare:()=>native.reflection.callStaticMethod(activity,'prepareBreak','()V'),
    ad:(id,reward)=>native.reflection.callStaticMethod(activity,'showAd','(IZ)V',id,reward),
};
const isAndroid=sys.isNative && sys.os===sys.OS.ANDROID;
const provider=isAndroid ? android : host.oceanPlatform;
let requestId=0;

export const platform={
    get ads(){return !!provider?.enabled;},
    hosted:!!host.oceanPlatform,
    bind(back:()=>void){host.oceanBack=back;},
    dispose(){delete host.oceanBack;delete host.oceanAd;},
    pending:()=>provider?.pending(),
    ack:(id:string)=>provider?.ack(id),
    prepare:()=>provider?.prepare?.(),
    vibrate(seconds:number){
        if(isAndroid)native.reflection.callStaticMethod('com/cocos/lib/CocosHelper','vibrate','(F)V',seconds);
    },
    show(reward:boolean,done:(status:number)=>void){
        if(!provider){done(-1);return;}
        const id=++requestId;
        host.oceanAd=(token,status)=>{
            if(id!==token)return;
            delete host.oceanAd;
            done(status);
        };
        try {provider.ad(id,reward);}
        catch {host.oceanAd?.(id,-1);}
    },
};
