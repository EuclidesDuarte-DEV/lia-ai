package dev.liaai.mobile;
import android.app.*;import android.os.*;import android.content.*;import android.content.pm.PackageManager;import android.graphics.drawable.Icon;import android.net.Uri;import android.util.Rational;import android.widget.VideoView;
import java.util.Arrays;
public class AvatarActivity extends Activity {
 private VideoView video;private String state="";private boolean registered,entered;
 private final BroadcastReceiver receiver=new BroadcastReceiver(){@Override public void onReceive(Context c,Intent i){showState(CaptureService.currentAvatarState());}};
 private PictureInPictureParams params(){
  PendingIntent talk=PendingIntent.getActivity(this,5,new Intent(this,QuestionActivity.class).setAction("talk").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_MULTIPLE_TASK),PendingIntent.FLAG_IMMUTABLE);
  if(!CaptureService.isActive()){
   RemoteAction chat = new RemoteAction(Icon.createWithResource(this,android.R.drawable.ic_btn_speak_now),"Conversar","Conversar sem captura",talk);
   return new PictureInPictureParams.Builder().setAspectRatio(new Rational(9,16)).setActions(Arrays.asList(chat)).build();
  }
  PendingIntent ask=PendingIntent.getActivity(this,7,new Intent(this,QuestionActivity.class).setAction("ask").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_MULTIPLE_TASK),PendingIntent.FLAG_IMMUTABLE);
  PendingIntent stop=PendingIntent.getService(this,6,new Intent(this,CaptureService.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
  return new PictureInPictureParams.Builder().setAspectRatio(new Rational(9,16)).setActions(Arrays.asList(new RemoteAction(Icon.createWithResource(this,android.R.drawable.ic_btn_speak_now),"Conversar","Conversar sem captura",talk),new RemoteAction(Icon.createWithResource(this,android.R.drawable.ic_menu_view),"Ver tela","Perguntar sobre tela autorizada",ask),new RemoteAction(Icon.createWithResource(this,android.R.drawable.ic_menu_close_clear_cancel),"Parar tela","Encerrar captura",stop))).build();
 }
 @Override public void onCreate(Bundle b){super.onCreate(b);video=new VideoView(this);setContentView(video);
  if(!getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)){android.widget.Toast.makeText(this,"Este aparelho não oferece janela flutuante.",0).show();finish();return;}
  if(Build.VERSION.SDK_INT>=33)registerReceiver(receiver,new IntentFilter(CaptureService.AVATAR_STATE),Context.RECEIVER_NOT_EXPORTED);else registerReceiver(receiver,new IntentFilter(CaptureService.AVATAR_STATE));registered=true;
  video.setOnPreparedListener(player->{player.setLooping(true);player.setVolume(0,0);video.start();if(!entered){try{entered=enterPictureInPictureMode(params());}catch(RuntimeException denied){entered=false;}
   if(!entered){android.widget.Toast.makeText(this,"Ative a permissão de vídeo em janela para a LIA nas configurações.",android.widget.Toast.LENGTH_LONG).show();finish();}}});
  video.setOnErrorListener((mp,what,extra)->{if(!"idle".equals(state)){showState("idle");return true;}finish();return true;});
  showState(CaptureService.isActive()?CaptureService.currentAvatarState():"idle");
 }
 private void showState(String value){if("stopped".equals(value)){finish();return;}if(value.equals(state))return;state=value;String clip="speaking".equals(value)?"lia-falando.mp4":"thinking".equals(value)?"lia-pensando-mudo.mp4":"lia-parada.mp4";video.setVideoURI("lia-parada.mp4".equals(clip)
   ? Uri.parse("android.resource://"+getPackageName()+"/"+R.raw.lia_idle)
   : Uri.parse("https://"+MainActivity.HOST+"/static/videos/"+clip));}
 @Override public void onStop(){super.onStop();if(!isInPictureInPictureMode())finish();}
 @Override public void onDestroy(){if(registered)unregisterReceiver(receiver);if(video!=null)video.stopPlayback();super.onDestroy();}
}
