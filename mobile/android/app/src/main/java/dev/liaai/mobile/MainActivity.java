package dev.liaai.mobile;
import android.app.*;import android.os.*;import android.content.*;import android.media.projection.*;import android.webkit.*;import android.widget.*;import android.view.*;import org.json.JSONObject;

public class MainActivity extends Activity {
 static final String HOST="lia-ai.educamaisdigital.workers.dev"; WebView web;
 @Override public void onCreate(Bundle b){super.onCreate(b);
  LinearLayout root=new LinearLayout(this);root.setOrientation(1);
  Button start=new Button(this);start.setText("Autorizar acompanhamento");start.setOnClickListener(v->{
   if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},9);return;}
   MediaProjectionManager manager=getSystemService(MediaProjectionManager.class);
   startActivityForResult(Build.VERSION.SDK_INT>=34?manager.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay()):manager.createScreenCaptureIntent(),8);
  });root.addView(start);
  Button avatar=new Button(this);avatar.setText("Abrir avatar flutuante");avatar.setOnClickListener(v->startActivity(new Intent(this,AvatarActivity.class)));root.addView(avatar);
  TextView help=new TextView(this);help.setText("Após autorizar a tela, use Conversar (sem captura) ou Ver tela na notificação. Você pode ditar a pergunta pelo teclado.");root.addView(help);
  Button use=new Button(this);use.setText("Revisar captura na LIA");use.setOnClickListener(v->{
   if(!trusted(web.getUrl()))return;String data=CaptureService.take();
   if(data==null){Toast.makeText(this,"Use Capturar tela na notificação primeiro.",Toast.LENGTH_LONG).show();return;}
   web.evaluateJavascript("window.dispatchEvent(new CustomEvent('lia-native-screenshot',{detail:"+JSONObject.quote(data)+"}))",null);
  });root.addView(use);
  Button stop=new Button(this);stop.setText("Encerrar compartilhamento");stop.setOnClickListener(v->{stopService(new Intent(this,CaptureService.class));CaptureService.clear();});root.addView(stop);
  web=new WebView(this);web.getSettings().setJavaScriptEnabled(true);web.getSettings().setDomStorageEnabled(true);
  web.getSettings().setAllowFileAccess(false);web.getSettings().setAllowContentAccess(false);
  web.setWebViewClient(new WebViewClient(){@Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest r){return !trusted(r.getUrl().toString());}});
  root.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(root);web.loadUrl("https://"+HOST+"/conversar");
 }
 static boolean trusted(String value){if(value==null)return false;android.net.Uri u=android.net.Uri.parse(value);return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443)&&u.getUserInfo()==null;}
 @Override protected void onActivityResult(int r,int code,Intent data){super.onActivityResult(r,code,data);if(r==8&&code==RESULT_OK&&data!=null){Intent i=new Intent(this,CaptureService.class).putExtra("code",code).putExtra("consent",data);startForegroundService(i);}}
}
