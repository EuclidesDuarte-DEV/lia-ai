package dev.liaai.mobile;
import android.app.*;import android.content.*;import android.content.pm.ServiceInfo;import android.graphics.*;import android.hardware.display.*;import android.media.*;import android.media.projection.*;import android.os.*;import android.util.*;import android.view.*;import java.io.*;

public class CaptureService extends Service {
 private MediaProjection projection;private VirtualDisplay display;private ImageReader reader;private HandlerThread thread;private Handler handler;private volatile long requestUntil;private static String frame;
 private static long expires;private int width,height;
 static synchronized String take(){String out=SystemClock.elapsedRealtime()<expires?frame:null;clear();return out;}
 static synchronized void clear(){frame=null;expires=0;}
 static synchronized void save(String data){frame=data;expires=SystemClock.elapsedRealtime()+120000;}
 @Override public IBinder onBind(Intent i){return null;}
 @Override public int onStartCommand(Intent i,int flags,int id){
  if(i==null){stopSelf();return START_NOT_STICKY;}
  if("stop".equals(i.getAction())){stopSelf();return START_NOT_STICKY;}
  if("capture".equals(i.getAction())){if(projection!=null){clear();requestUntil=SystemClock.elapsedRealtime()+5000;}return START_NOT_STICKY;}
  if(projection!=null)return START_NOT_STICKY;
  Intent consent=Build.VERSION.SDK_INT>=33?i.getParcelableExtra("consent",Intent.class):i.getParcelableExtra("consent");
  if(consent==null){stopSelf();return START_NOT_STICKY;}
  NotificationManager nm=getSystemService(NotificationManager.class);nm.createNotificationChannel(new NotificationChannel("capture","Acompanhamento LIA",NotificationManager.IMPORTANCE_LOW));
  PendingIntent cap=PendingIntent.getService(this,1,new Intent(this,CaptureService.class).setAction("capture"),PendingIntent.FLAG_IMMUTABLE);
  PendingIntent stop=PendingIntent.getService(this,2,new Intent(this,CaptureService.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
  Notification n=new Notification.Builder(this,"capture").setSmallIcon(android.R.drawable.ic_menu_view).setContentTitle("LIA: tela autorizada").setContentText("Captura local somente ao tocar em Capturar tela.").setOngoing(true).addAction(new Notification.Action.Builder(null,"Capturar tela",cap).build()).addAction(new Notification.Action.Builder(null,"Parar",stop).build()).build();
  if(Build.VERSION.SDK_INT>=29)startForeground(1,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);else startForeground(1,n);
  try{
   thread=new HandlerThread("lia-capture");thread.start();handler=new Handler(thread.getLooper());
   projection=getSystemService(MediaProjectionManager.class).getMediaProjection(i.getIntExtra("code",0),consent);
   if(projection==null)throw new IllegalStateException("No consent");
   projection.registerCallback(new MediaProjection.Callback(){@Override public void onStop(){stopSelf();}@Override public void onCapturedContentResize(int w,int h){if(w>0&&h>0&&display!=null)resize(w,h);}},handler);
   DisplayMetrics dm=getResources().getDisplayMetrics();width=dm.widthPixels;height=dm.heightPixels;
   if(Build.VERSION.SDK_INT>=30){android.graphics.Rect bounds=getSystemService(WindowManager.class).getMaximumWindowMetrics().getBounds();width=bounds.width();height=bounds.height();}
   configureReader(width,height);display=projection.createVirtualDisplay("LIA authorized capture",width,height,dm.densityDpi,DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,reader.getSurface(),null,handler);
  }catch(Exception e){stopSelf();}
  return START_NOT_STICKY;
 }
 private void configureReader(int w,int h){reader=ImageReader.newInstance(w,h,PixelFormat.RGBA_8888,2);reader.setOnImageAvailableListener(r->{try(Image image=r.acquireLatestImage()){
  if(image==null||requestUntil==0||SystemClock.elapsedRealtime()>requestUntil)return;
  requestUntil=0;Image.Plane p=image.getPlanes()[0];int iw=image.getWidth(),ih=image.getHeight();
  Bitmap padded=Bitmap.createBitmap(p.getRowStride()/p.getPixelStride(),ih,Bitmap.Config.ARGB_8888);padded.copyPixelsFromBuffer(p.getBuffer());Bitmap crop=Bitmap.createBitmap(padded,0,0,iw,ih);
  float scale=Math.min(1f,1440f/Math.max(iw,ih));Bitmap small=Bitmap.createScaledBitmap(crop,Math.max(1,(int)(iw*scale)),Math.max(1,(int)(ih*scale)),true);
  ByteArrayOutputStream out=new ByteArrayOutputStream();small.compress(Bitmap.CompressFormat.JPEG,75,out);String result="data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
  if(result.length()<=380000)save(result);
  if(small!=crop)small.recycle();if(crop!=padded)crop.recycle();padded.recycle();
 }catch(Exception ignored){}},handler);}
 private void resize(int w,int h){if(w==width&&h==height)return;try{ImageReader old=reader;configureReader(w,h);display.resize(w,h,getResources().getDisplayMetrics().densityDpi);display.setSurface(reader.getSurface());old.close();width=w;height=h;}catch(Exception e){stopSelf();}}
 @Override public void onDestroy(){requestUntil=0;clear();if(display!=null)display.release();if(reader!=null)reader.close();if(projection!=null)projection.stop();if(thread!=null)thread.quitSafely();super.onDestroy();}
}
