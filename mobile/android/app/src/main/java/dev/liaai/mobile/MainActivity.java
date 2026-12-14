package dev.liaai.mobile;
import android.app.*;import android.os.*;import android.content.*;import android.media.projection.*;import android.webkit.*;import android.widget.*;import android.view.*;import org.json.JSONObject;

public class MainActivity extends Activity {
 private VisionControls vision;
 static final String HOST="lia-ai.educamaisdigital.workers.dev"; WebView web; private TextView help;private Button start;private boolean launchPending;private final Handler ui=new Handler(Looper.getMainLooper());
 @Override public void onCreate(Bundle b){super.onCreate(b);
  LinearLayout root=new LinearLayout(this);root.setOrientation(1);
  if(Build.VERSION.SDK_INT>=30)root.setOnApplyWindowInsetsListener((view,insets)->{
   android.graphics.Insets edges=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
   view.setPadding(edges.left,edges.top,edges.right,edges.bottom);
   return insets;
  });
  start=new Button(this);start.setText("Ativar acompanhamento");start.setOnClickListener(v->{if(CaptureService.isActive()){openAvatar();return;}if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},9);return;}requestCapture();});root.addView(start);
  Button avatar=new Button(this);avatar.setText("Abrir avatar flutuante");avatar.setOnClickListener(v->startActivity(new Intent(this,AvatarActivity.class)));root.addView(avatar);
  Button chat=new Button(this);chat.setText("Chat sobre outros apps");
  chat.setOnClickListener(v->startFloatingChat());root.addView(chat);
  help=new TextView(this);help.setText("Autorize a tela inteira. A LIA abrirá o avatar quando a captura estiver pronta. Toque no avatar para Conversar ou Ver tela.");root.addView(help);
  Button local=new Button(this);local.setText("Captura local");local.setOnClickListener(v->{if(CaptureService.isActive())startService(new Intent(this,CaptureService.class).setAction("capture"));});root.addView(local);
  Button use=new Button(this);use.setText("Revisar captura na LIA");use.setOnClickListener(v->{
   if(!trusted(web.getUrl()))return;String data=CaptureService.take();
   if(data==null){Toast.makeText(this,"Toque em Captura local no aplicativo primeiro.",Toast.LENGTH_LONG).show();return;}
   web.evaluateJavascript("window.dispatchEvent(new CustomEvent('lia-native-screenshot',{detail:"+JSONObject.quote(data)+"}))",null);
  });root.addView(use);
  Button stop=new Button(this);stop.setText("Encerrar compartilhamento");stop.setOnClickListener(v->{launchPending=false;stopService(new Intent(this,FloatingChat.class));stopService(new Intent(this,CaptureService.class));CaptureService.clear();help.setText("Acompanhamento encerrado.");});root.addView(stop);
  web=new WebView(this);web.getSettings().setJavaScriptEnabled(true);web.getSettings().setDomStorageEnabled(true);
  web.getSettings().setAllowFileAccess(false);web.getSettings().setAllowContentAccess(false);
  vision=new VisionControls(this,web);
  web.setWebViewClient(new WebViewClient(){
   @Override public void doUpdateVisitedHistory(WebView v,String url,boolean reload){super.doUpdateVisitedHistory(v,url,reload);rememberConversation(url);}
   @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){super.onPageStarted(v,url,icon);rememberConversation(url);}
@Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest r){return !trusted(r.getUrl().toString());}});
  root.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(root);openConversation(getIntent());
 }
 private void rememberConversation(String value){
  String thread=trusted(value)?android.net.Uri.parse(value).getQueryParameter("chat"):null;
  getSharedPreferences("companion",MODE_PRIVATE).edit().putString("thread",validThread(thread)?thread:"").apply();
 }
 static boolean validThread(String id){return id!=null&&id.matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");}
 private void openConversation(Intent intent){
  android.net.Uri uri=intent.getData();
  String id=uri!=null && "liaai".equals(uri.getScheme()) && "acompanhar".equals(uri.getHost())?uri.getQueryParameter("chat"):null;
  web.loadUrl("https://"+HOST+"/conversar"+(validThread(id)?"?chat="+id:""));
 }
 @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);if(Intent.ACTION_VIEW.equals(intent.getAction()))openConversation(intent);}
 static boolean trusted(String value){if(value==null)return false;android.net.Uri u=android.net.Uri.parse(value);return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443)&&u.getUserInfo()==null;}
 private void startFloatingChat(){
  if(!android.provider.Settings.canDrawOverlays(this)){
   new AlertDialog.Builder(this).setTitle("Chat sobre outros apps")
    .setMessage("Autorize a LIA a aparecer sobre outros apps e depois toque novamente em Chat sobre outros apps. O painel mostra a conversa na tela e não captura a tela nem o microfone. Feche pelo × ou pela notificação.")
    .setNegativeButton("Cancelar",null).setPositiveButton("Abrir ajustes",(d,w)->{
     try{startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION,android.net.Uri.parse("package:"+getPackageName())));}
     catch(ActivityNotFoundException ex){help.setText("Procure a permissão Exibir sobre outros apps nos ajustes da LIA.");}
    }).show();return;
  }
  if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0){
   requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},22);return;
  }
  try{startForegroundService(new Intent(this,FloatingChat.class).setAction("open"));}
  catch(RuntimeException ex){help.setText("O Android não permitiu iniciar a janela. Verifique as permissões da LIA.");}
 }
 private void requestCapture(){try{MediaProjectionManager manager=getSystemService(MediaProjectionManager.class);startActivityForResult(Build.VERSION.SDK_INT>=34?manager.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay()):manager.createScreenCaptureIntent(),8);}catch(Exception ex){help.setText("O sistema não conseguiu abrir a autorização.");}}
 @Override public void onRequestPermissionsResult(int r,String[] permissions,int[] results){super.onRequestPermissionsResult(r,permissions,results);if(r==VisionControls.CAMERA&&vision!=null){vision.cameraResult(results);return;}if(r==22){if(results.length>0&&results[0]==0)startFloatingChat();else help.setText("Autorize as notificações para poder encerrar o painel.");return;}if(r==9){if(results.length>0&&results[0]==0)requestCapture();else help.setText("Autorize as notificações para acessar os controles de acompanhamento.");}}
 private void openAvatar(){startActivity(new Intent(this,AvatarActivity.class));}
 private void waitForCapture(int attempts){if(!launchPending||isFinishing()||isDestroyed())return;if(CaptureService.isActive()){launchPending=false;help.setText("Tela autorizada. Use Ver tela ou Conversar na janela flutuante.");start.setEnabled(true);openAvatar();return;}if(attempts<=0){launchPending=false;start.setEnabled(true);help.setText("Não consegui iniciar a captura. Tente autorizar novamente.");return;}ui.postDelayed(()->waitForCapture(attempts-1),250);}
 @Override protected void onActivityResult(int r,int code,Intent data){super.onActivityResult(r,code,data);if(r==VisionControls.PICK&&vision!=null){vision.fileResult(code,data);return;}if(r!=8)return;if(code!=RESULT_OK||data==null){help.setText("Captura não autorizada.");return;}try{Intent i=new Intent(this,CaptureService.class).putExtra("code",code).putExtra("consent",data);startForegroundService(i);launchPending=true;start.setEnabled(false);help.setText("Iniciando captura autorizada…");waitForCapture(32);}catch(Exception ex){help.setText("Não consegui iniciar o acompanhamento.");}}
 @Override protected void onDestroy(){if(vision!=null)vision.close();launchPending=false;ui.removeCallbacksAndMessages(null);super.onDestroy();}
}
