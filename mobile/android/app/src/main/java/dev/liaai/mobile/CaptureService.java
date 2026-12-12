package dev.liaai.mobile;
import android.app.*;import android.content.*;import android.content.pm.ServiceInfo;import android.graphics.*;import android.hardware.display.*;import android.media.*;import android.media.projection.*;import android.os.*;import android.util.*;import android.view.*;import java.io.*;import java.net.*;import java.util.Locale;import java.util.concurrent.*;import android.speech.tts.TextToSpeech;import android.webkit.CookieManager;import org.json.JSONObject;

public class CaptureService extends Service {
 private MediaProjection projection;private VirtualDisplay display;private ImageReader reader;private HandlerThread thread;private Handler handler;private volatile long requestUntil;private static String frame;
 private static long expires;private int width,height;
 private volatile String questionThread="",question;private volatile long captureAfter;private volatile boolean closed,asking;private volatile HttpURLConnection connection;private final ExecutorService network=Executors.newSingleThreadExecutor();private TextToSpeech speech;private boolean speechReady;
 static final String AVATAR_STATE="dev.liaai.mobile.AVATAR_STATE";private static volatile String avatarState="idle";
 static String currentAvatarState(){return avatarState;}
 private static volatile boolean activeCapture;
 static boolean isActive(){return activeCapture;}
 private void state(String value){avatarState=value;sendBroadcast(new Intent(AVATAR_STATE).setPackage(getPackageName()).putExtra("state",value));}
 static synchronized String take(){String out=SystemClock.elapsedRealtime()<expires?frame:null;clear();return out;}
 static synchronized void clear(){frame=null;expires=0;}
 static synchronized void save(String data){frame=data;expires=SystemClock.elapsedRealtime()+120000;}
 @Override public IBinder onBind(Intent i){return null;}
 @Override public int onStartCommand(Intent i,int flags,int id){
  if(i==null){stopSelf();return START_NOT_STICKY;}
  if("stop".equals(i.getAction())){stopSelf();return START_NOT_STICKY;}
  if("ask".equals(i.getAction())||"talk".equals(i.getAction())){
   Bundle input=RemoteInput.getResultsFromIntent(i);CharSequence value=input==null?i.getStringExtra("explicit_question"):input.getCharSequence("question");
   if(projection!=null&&!asking&&value!=null&&!getSystemService(KeyguardManager.class).isDeviceLocked()){
    String q=value.toString().trim();if(!q.isEmpty()&&q.length()<=2000){asking=true;questionThread=getSharedPreferences("companion",MODE_PRIVATE).getString("thread","");state("thinking");if("talk".equals(i.getAction())){notice("LIA está pensando…",null);ask(q,null);return START_NOT_STICKY;}question=q;captureAfter=SystemClock.elapsedRealtime()+3000;requestUntil=captureAfter+5000;notice("Feche a notificação. A LIA capturará a tela atual em 3 segundos.",null);handler.postDelayed(()->{if(question!=null){question=null;requestUntil=0;asking=false;state("idle");notice("Não consegui obter uma imagem. Tente novamente.",null);}},8500);}
   }return START_NOT_STICKY;
  }
  if("capture".equals(i.getAction())){if(projection!=null&&!asking){clear();captureAfter=0;requestUntil=SystemClock.elapsedRealtime()+5000;}return START_NOT_STICKY;}
  if(projection!=null)return START_NOT_STICKY;
  Intent consent=Build.VERSION.SDK_INT>=33?i.getParcelableExtra("consent",Intent.class):i.getParcelableExtra("consent");
  if(consent==null){stopSelf();return START_NOT_STICKY;}
  NotificationManager nm=getSystemService(NotificationManager.class);nm.createNotificationChannel(new NotificationChannel("capture","Acompanhamento LIA",NotificationManager.IMPORTANCE_LOW));
  Notification n=notification("Tela autorizada. Pergunte pela notificação; não exiba dados privados.",null);
  if(Build.VERSION.SDK_INT>=29)startForeground(1,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);else startForeground(1,n);
  state("idle");speech=new TextToSpeech(this,status->{if(status==TextToSpeech.SUCCESS&&!closed){speechReady=true;speech.setLanguage(new Locale("pt","BR"));speech.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener(){public void onStart(String id){if(!closed)state("speaking");}public void onDone(String id){if(!closed)state("idle");}public void onError(String id){if(!closed)state("idle");}public void onStop(String id,boolean interrupted){if(!closed)state("idle");}});}});
  try{
   thread=new HandlerThread("lia-capture");thread.start();handler=new Handler(thread.getLooper());
   projection=getSystemService(MediaProjectionManager.class).getMediaProjection(i.getIntExtra("code",0),consent);
   if(projection==null)throw new IllegalStateException("No consent");
   projection.registerCallback(new MediaProjection.Callback(){@Override public void onStop(){closed=true;activeCapture=false;clear();stopSelf();}@Override public void onCapturedContentResize(int w,int h){if(w>0&&h>0&&display!=null)resize(w,h);}},handler);
   DisplayMetrics dm=getResources().getDisplayMetrics();width=dm.widthPixels;height=dm.heightPixels;
   if(Build.VERSION.SDK_INT>=30){android.graphics.Rect bounds=getSystemService(WindowManager.class).getMaximumWindowMetrics().getBounds();width=bounds.width();height=bounds.height();}
   configureReader(width,height);display=projection.createVirtualDisplay("LIA authorized capture",width,height,dm.densityDpi,DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,reader.getSurface(),null,handler);activeCapture=display!=null;if(!activeCapture)throw new IllegalStateException("Display unavailable");
  }catch(Exception e){stopSelf();}
  return START_NOT_STICKY;
 }
 private void configureReader(int w,int h){reader=ImageReader.newInstance(w,h,PixelFormat.RGBA_8888,2);reader.setOnImageAvailableListener(r->{try(Image image=r.acquireLatestImage()){
  if(closed||image==null||getSystemService(KeyguardManager.class).isDeviceLocked()||requestUntil==0||SystemClock.elapsedRealtime()>requestUntil||SystemClock.elapsedRealtime()<captureAfter)return;
  requestUntil=0;Image.Plane p=image.getPlanes()[0];int iw=image.getWidth(),ih=image.getHeight();
  Bitmap padded=Bitmap.createBitmap(p.getRowStride()/p.getPixelStride(),ih,Bitmap.Config.ARGB_8888);padded.copyPixelsFromBuffer(p.getBuffer());Bitmap crop=Bitmap.createBitmap(padded,0,0,iw,ih);
  float scale=Math.min(1f,1440f/Math.max(iw,ih));Bitmap small=Bitmap.createScaledBitmap(crop,Math.max(1,(int)(iw*scale)),Math.max(1,(int)(ih*scale)),true);
  ByteArrayOutputStream out=new ByteArrayOutputStream();small.compress(Bitmap.CompressFormat.JPEG,75,out);String result="data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
  String q=question;question=null;
  if(closed)return;
  if(result.length()<=380000){if(q!=null)ask(q,result);else save(result);}else if(q!=null){asking=false;state("idle");notice("Imagem muito grande. Tente outra página.",null);}
  if(small!=crop)small.recycle();if(crop!=padded)crop.recycle();padded.recycle();
 }catch(Exception ignored){}},handler);}
 private void resize(int w,int h){if(w==width&&h==height)return;try{ImageReader old=reader;configureReader(w,h);display.resize(w,h,getResources().getDisplayMetrics().densityDpi);display.setSurface(reader.getSurface());old.close();width=w;height=h;}catch(Exception e){stopSelf();}}
 @Override public void onDestroy(){activeCapture=false;closed=true;state("stopped");question=null;requestUntil=0;clear();if(connection!=null)connection.disconnect();network.shutdownNow();if(speech!=null){speech.stop();speech.shutdown();}if(display!=null)display.release();if(reader!=null)reader.close();if(projection!=null)projection.stop();if(thread!=null)thread.quitSafely();super.onDestroy();}

 private Notification notification(String status,String answer){
  PendingIntent cap=PendingIntent.getService(this,1,new Intent(this,CaptureService.class).setAction("capture"),PendingIntent.FLAG_IMMUTABLE);
  PendingIntent stop=PendingIntent.getService(this,2,new Intent(this,CaptureService.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
  PendingIntent talk=PendingIntent.getService(this,4,new Intent(this,CaptureService.class).setAction("talk"),PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0));
  PendingIntent ask=PendingIntent.getService(this,3,new Intent(this,CaptureService.class).setAction("ask"),PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0));
  RemoteInput remote=new RemoteInput.Builder("question").setLabel("Pergunte à LIA sobre a tela").build();
  Notification.Action talkAction=new Notification.Action.Builder(android.R.drawable.ic_btn_speak_now,"Conversar",talk).addRemoteInput(new RemoteInput.Builder("question").setLabel("Fale ou digite, sem captura").build()).build();
  Notification.Action questionAction=new Notification.Action.Builder(android.R.drawable.ic_menu_help,"Ver tela",ask).addRemoteInput(remote).build();
  Notification.Builder b=new Notification.Builder(this,"capture").setSmallIcon(android.R.drawable.ic_menu_view).setContentTitle("LIA Companion").setContentText(status).setVisibility(Notification.VISIBILITY_PRIVATE).setOnlyAlertOnce(true).setOngoing(true).addAction(talkAction).addAction(questionAction).addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel,"Parar",stop).build());
  if(answer!=null)b.setStyle(new Notification.BigTextStyle().bigText(answer));return b.build();
 }
 private void notice(String status,String answer){if(!closed)getSystemService(NotificationManager.class).notify(1,notification(status,answer));}
 private void ask(String q,String image){
  if(closed)return;
  final String selectedThread=questionThread;
  network.execute(()->{
   String answer=null;
   try{
    if(closed || getSystemService(KeyguardManager.class).isDeviceLocked())throw new IOException("Sessão interrompida.");
    String origin="https://"+MainActivity.HOST,cookie=CookieManager.getInstance().getCookie(origin+"/conversar");
    if(cookie==null||!cookie.contains("lia3_session="))throw new IOException("Entre na LIA antes de usar o acompanhamento.");
    HttpURLConnection con=(HttpURLConnection)new URL(origin+(image==null?"/api/chat":"/api/workspace/screen/ask")).openConnection();connection=con;
    if(MainActivity.validThread(selectedThread))con.setRequestProperty("x-lia-conversation",selectedThread);
    con.setInstanceFollowRedirects(false);con.setRequestMethod("POST");con.setConnectTimeout(15000);con.setReadTimeout(60000);con.setDoOutput(true);
    con.setRequestProperty("Content-Type","application/json");con.setRequestProperty("Origin",origin);con.setRequestProperty("Cookie",cookie);
    JSONObject body=image==null?new JSONObject().put("message",q):new JSONObject().put("question",q).put("frame",image).put("confirm_screen",true);
    byte[] data=body.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
    if(closed||getSystemService(KeyguardManager.class).isDeviceLocked())throw new IOException("Pedido interrompido.");
    try(OutputStream out=con.getOutputStream()){out.write(data);}
    int code=con.getResponseCode();if(code!=200)throw new IOException(code==429?"Limite de análise atingido.":"Não consegui consultar a LIA. Verifique a conta.");
    ByteArrayOutputStream out=new ByteArrayOutputStream();try(InputStream in=con.getInputStream()){byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1){out.write(b,0,n);if(out.size()>256000)throw new IOException("Resposta muito grande.");}}
    if(image!=null){JSONObject result=new JSONObject(out.toString("UTF-8"));if(!result.optBoolean("screen_analyzed"))throw new IOException("Análise indisponível.");answer=result.optString("response");}
    else{for(String line:out.toString("UTF-8").split("\n")){if(line.trim().isEmpty())continue;JSONObject event=new JSONObject(line);if("error".equals(event.optString("type")))throw new IOException(event.optString("message"));if("done".equals(event.optString("type")))answer=event.optString("response");}}
    if(answer==null||answer.isEmpty())throw new IOException("Resposta vazia.");
   }catch(Exception e){if(!closed)notice("Não consegui concluir a pergunta. Confira a conta ou o limite.",null);}
   finally{if(connection!=null)connection.disconnect();connection=null;asking=false;if(answer==null)state("idle");}
   if(answer!=null&&!closed){final String response=answer;new Handler(Looper.getMainLooper()).post(()->{if(!closed){notice("Resposta da LIA",response);if(speechReady&&speech!=null&&!getSystemService(KeyguardManager.class).isDeviceLocked()){if(speech.speak(response.substring(0,Math.min(response.length(),3500)),TextToSpeech.QUEUE_FLUSH,null,"lia-answer")==TextToSpeech.ERROR)state("idle");}else state("idle");}});}
  });
 }
}
