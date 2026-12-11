package dev.liaai.mobile;
import android.app.*;import android.os.*;import android.content.pm.PackageManager;import android.net.Uri;import android.util.Rational;import android.widget.VideoView;
public class AvatarActivity extends Activity {
 private VideoView video;
 @Override public void onCreate(Bundle b){super.onCreate(b);video=new VideoView(this);setContentView(video);
  if(!getPackageManager().hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)){android.widget.Toast.makeText(this,"Este aparelho não oferece janela flutuante.",0).show();finish();return;}
  video.setVideoURI(Uri.parse("https://"+MainActivity.HOST+"/static/videos/lia-parada.mp4"));
  video.setOnPreparedListener(player->{player.setLooping(true);player.setVolume(0,0);video.start();try{enterPictureInPictureMode(new PictureInPictureParams.Builder().setAspectRatio(new Rational(9,16)).build());}catch(Exception ignored){}});
  video.setOnErrorListener((mp,what,extra)->{finish();return true;});
 }
 @Override public void onStop(){super.onStop();if(!isInPictureInPictureMode())finish();}
 @Override public void onDestroy(){if(video!=null)video.stopPlayback();super.onDestroy();}
}
