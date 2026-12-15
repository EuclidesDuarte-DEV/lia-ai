package dev.liaai.mobile;

import android.app.*;
import android.content.*;
import android.content.res.Configuration;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.view.*;
import android.view.inputmethod.*;
import android.webkit.CookieManager;
import android.widget.*;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.*;
import org.json.JSONObject;

// User-started text panel. No camera, accessibility, mic or projection service.
public final class FloatingChat extends Service {
 private static final String ORIGIN="https://"+MainActivity.HOST;
 private final Handler main=new Handler(Looper.getMainLooper());
 private final ExecutorService network=Executors.newSingleThreadExecutor();
 private volatile HttpURLConnection connection;
 private volatile boolean closed;
 private WindowManager windows;
 private WindowManager.LayoutParams layout;
 private LinearLayout root,body,log;
 private ScrollView scroller;
 private VideoView avatar;
 private EditText question;
 private Button send,size,sound;
 private TextToSpeech speech;
 private String thread,session;
 private boolean audio,small,busy,registered;
 private final BroadcastReceiver lock=new BroadcastReceiver(){
  @Override public void onReceive(Context context,Intent intent){finish();}
 };
 private final Runnable guard=new Runnable(){
  @Override public void run(){
   if(closed)return;
   if(!permitted() || !sameConversation()){finish();return;}
   main.postDelayed(this,2500);
  }
 };
 private boolean permitted(){return Settings.canDrawOverlays(this)&&!getSystemService(KeyguardManager.class).isDeviceLocked();}
 private String activeThread(){return getSharedPreferences("companion",MODE_PRIVATE).getString("thread","");}
 private String currentSession(){
  String cookies=CookieManager.getInstance().getCookie(ORIGIN+"/conversar");
  if(cookies!=null)for(String part:cookies.split(";"))if(part.trim().matches("lia3_session=[a-f0-9]{64}"))return part.trim();
  return null;
 }
 private boolean sameConversation(){return thread.equals(activeThread())&&session.equals(currentSession());}
 @Override public IBinder onBind(Intent intent){return null;}
 @Override public int onStartCommand(Intent intent,int flags,int id){
  if(intent==null||!"open".equals(intent.getAction())||!permitted()||closed){finish();return START_NOT_STICKY;}
  if(root!=null){if(!sameConversation())finish();else resize(false);return START_NOT_STICKY;}
  String channel="floating-chat";
  getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(channel,"Chat flutuante",NotificationManager.IMPORTANCE_LOW));
  PendingIntent end=PendingIntent.getService(this,31,new Intent(this,FloatingChat.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
  Notification notice=new Notification.Builder(this,channel).setSmallIcon(android.R.drawable.ic_dialog_email)
   .setContentTitle("LIA • Chat flutuante").setContentText("Toque para encerrar o painel")
   .setOngoing(true).setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(end)
   .addAction(new Notification.Action.Builder((android.graphics.drawable.Icon)null,"Encerrar chat",end).build()).build();
  try{
   startForeground(25,notice);
   session=currentSession();thread=activeThread();
   if(session==null){Toast.makeText(this,"Aguarde a conversa carregar na LIA e tente de novo.",Toast.LENGTH_LONG).show();finish();return START_NOT_STICKY;}
   IntentFilter filter=new IntentFilter(Intent.ACTION_SCREEN_OFF);
   if(Build.VERSION.SDK_INT>=33)registerReceiver(lock,filter,Context.RECEIVER_NOT_EXPORTED);else registerReceiver(lock,filter);
   registered=true;
   buildPanel();
   main.postDelayed(guard,2500);
  }catch(RuntimeException ex){Toast.makeText(this,"O sistema não permitiu abrir o chat flutuante.",Toast.LENGTH_LONG).show();finish();}
  return START_NOT_STICKY;
 }
 private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
 private LinearLayout line(){LinearLayout row=new LinearLayout(this);row.setGravity(Gravity.CENTER_VERTICAL);return row;}
 private LinearLayout.LayoutParams fill(int height){return new LinearLayout.LayoutParams(0,height,1);}
 private Button button(String text,View.OnClickListener listener){
  Button b=new Button(this);b.setAllCaps(false);b.setText(text);b.setTextSize(14);b.setPadding(dp(3),0,dp(3),0);
  b.setMinWidth(0);b.setTextColor(0xff492b9f);b.setBackground(round(0xffeee8ff,13));b.setOnClickListener(listener);return b;
 }
 private GradientDrawable round(int color,int radius){
  GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));return d;
 }
 private void buildPanel(){
  windows=getSystemService(WindowManager.class);
  root=line();root.setOrientation(LinearLayout.VERTICAL);root.setPadding(dp(8),dp(6),dp(8),dp(6));
  root.setBackground(round(Color.WHITE,20));root.setElevation(dp(9));
  LinearLayout header=line();
  TextView grip=new TextView(this);grip.setText("⠿  LIA AI");grip.setTextColor(0xff45268f);grip.setTextSize(18);grip.setTypeface(Typeface.DEFAULT_BOLD);
  grip.setContentDescription("Mover conversa da LIA");
  grip.setOnTouchListener(new View.OnTouchListener(){
   int x,y;float downX,downY;
   @Override public boolean onTouch(View v,MotionEvent event){
    switch(event.getActionMasked()){
     case MotionEvent.ACTION_DOWN:x=layout.x;y=layout.y;downX=event.getRawX();downY=event.getRawY();return true;
     case MotionEvent.ACTION_MOVE:layout.x=x+Math.round(event.getRawX()-downX);layout.y=y+Math.round(event.getRawY()-downY);applyBounds();return true;
     default:return true;
    }
   }
  });
  size=button("−",v->resize(!small));size.setContentDescription("Minimizar conversa");
  Button close=button("×",v->finish());close.setContentDescription("Fechar chat flutuante");
  sound=button("Voz",v->{audio=!audio;sound.setText(audio?"Calar":"Voz");if(!audio)speech.stop();});
  sound.setEnabled(false);
  header.addView(grip,fill(dp(44)));header.addView(sound,dp(60),dp(42));header.addView(size,dp(44),dp(42));header.addView(close,dp(44),dp(42));
  root.addView(header,-1,dp(44));
  body=line();body.setOrientation(LinearLayout.VERTICAL);
  LinearLayout content=line();avatar=new VideoView(this);
  avatar.setVideoURI(Uri.parse("android.resource://"+getPackageName()+"/"+R.raw.lia_idle));
  avatar.setOnPreparedListener(player->{player.setLooping(true);player.setVolume(0,0);if(!small&&!closed)avatar.start();});
  avatar.setOnErrorListener((player,what,extra)->{avatar.setVisibility(View.GONE);return true;});
  content.addView(avatar,dp(80),dp(144));
  scroller=new ScrollView(this);log=line();log.setOrientation(LinearLayout.VERTICAL);scroller.addView(log,-1,-2);
  content.addView(scroller,fill(-1));body.addView(content,new LinearLayout.LayoutParams(-1,0,1));
  message("Converse por aqui. Este painel só envia o que você digitar ou ditar.",false);
  LinearLayout input=line();question=new EditText(this);question.setHint("Pergunte à LIA");question.setTextSize(16);
  question.setTextColor(0xff252239);question.setHintTextColor(0xff666278);question.setSingleLine();
  question.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(2000)});
  question.setImeOptions(EditorInfo.IME_ACTION_SEND|EditorInfo.IME_FLAG_NO_EXTRACT_UI|EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
  question.setOnEditorActionListener((v,a,e)->{if(a==EditorInfo.IME_ACTION_SEND){submit();return true;}return false;});
  send=button("Enviar",v->submit());send.setTextColor(Color.WHITE);send.setBackground(round(0xff6442cd,13));
  input.addView(question,fill(dp(48)));input.addView(send,dp(70),dp(44));body.addView(input,-1,dp(52));
  root.addView(body,new LinearLayout.LayoutParams(-1,0,1));
  layout=new WindowManager.LayoutParams(dp(335),dp(346),WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
   WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL|WindowManager.LayoutParams.FLAG_SECURE|WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,PixelFormat.TRANSLUCENT);
  layout.gravity=Gravity.TOP|Gravity.START;layout.x=dp(12);layout.y=dp(64);layout.setTitle("LIA Floating Chat");
  layout.softInputMode=WindowManager.LayoutParams.SOFT_INPUT_ADJUST_PAN|WindowManager.LayoutParams.SOFT_INPUT_STATE_UNCHANGED;
  root.setOnTouchListener((v,event)->{
   if(event.getActionMasked()==MotionEvent.ACTION_OUTSIDE&&question.hasFocus()){hideKeyboard();question.clearFocus();}
   return false;
  });
  applyBounds();windows.addView(root,layout);
  speech=new TextToSpeech(this,status->main.post(()->{
   if(!closed&&status==TextToSpeech.SUCCESS&&speech!=null)
    sound.setEnabled(speech.setLanguage(new Locale("pt","BR"))>=0);
  }));
 }
 private void resize(boolean compact){
  if(closed)return;
  small=compact;hideKeyboard();
  layout.setTitle(small?"LIA Floating Chat (minimized)":"LIA Floating Chat");
  size.setText(small?"+":"−");size.setContentDescription(small?"Expandir conversa":"Minimizar conversa");
  sound.setVisibility(small?View.GONE:View.VISIBLE);body.setVisibility(small?View.GONE:View.VISIBLE);
  if(small){avatar.pause();layout.flags|=WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;}
  else{layout.flags&=~WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;avatar.start();}
  applyBounds();
 }
 private void applyBounds(){
  if(root==null||closed)return;
  Configuration c=getResources().getConfiguration();
  int w=dp(c.screenWidthDp),h=dp(c.screenHeightDp);
  layout.width=Math.min(w,dp(small?190:335));layout.height=Math.min(h,dp(small?56:346));
  layout.x=Math.max(0,Math.min(layout.x,w-layout.width));layout.y=Math.max(0,Math.min(layout.y,h-layout.height));
  if(root.isAttachedToWindow())try{windows.updateViewLayout(root,layout);}catch(RuntimeException denied){finish();}
 }
 @Override public void onConfigurationChanged(Configuration c){super.onConfigurationChanged(c);applyBounds();}
 private void hideKeyboard(){if(question!=null)getSystemService(InputMethodManager.class).hideSoftInputFromWindow(question.getWindowToken(),0);}
 private TextView message(String text,boolean mine){
  TextView t=new TextView(this);t.setText(text);t.setTextSize(15);t.setPadding(dp(9),dp(7),dp(9),dp(7));
  t.setTextColor(mine?Color.WHITE:0xff211d36);t.setBackground(round(mine?0xff6342cd:0xfff5f2ff,12));
  if(log.getChildCount()>=20)log.removeViewAt(0);
  LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.setMargins(dp(5),dp(4),0,0);log.addView(t,p);scroll();return t;
 }
 private void scroll(){scroller.post(()->{if(!closed)scroller.fullScroll(View.FOCUS_DOWN);});}
 private void submit(){
  if(closed||busy)return;
  if(!permitted()||!sameConversation()){finish();return;}
  String text=question.getText().toString().trim();if(text.isEmpty())return;
  hideKeyboard();question.setText("");send.setEnabled(false);busy=true;
  if(speech!=null)speech.stop();
  message(text,true);TextView pending=message("Pensando…",false);
  network.execute(()->{
   String reply=null;String failure="Sem resposta. Confira sua conexão ou a sessão da LIA.";
   try{
    if(closed)return;
    HttpURLConnection con=(HttpURLConnection)new URL(ORIGIN+"/api/chat").openConnection();connection=con;
    con.setRequestMethod("POST");con.setInstanceFollowRedirects(false);
    con.setRequestProperty("Cookie",session);con.setRequestProperty("Origin",ORIGIN);con.setRequestProperty("Content-Type","application/json");
    if(MainActivity.validThread(thread))con.setRequestProperty("x-lia-conversation",thread);
    con.setDoOutput(true);con.setConnectTimeout(12000);con.setReadTimeout(50000);
    byte[] data=new JSONObject().put("message",text).toString().getBytes(StandardCharsets.UTF_8);
    if(closed)return;
    try(OutputStream out=con.getOutputStream()){out.write(data);}
    if(con.getResponseCode()==429)failure="Limite de solicitações atingido.";
    else if(con.getResponseCode()==200){
     try(BufferedReader in=new BufferedReader(new InputStreamReader(con.getInputStream(),StandardCharsets.UTF_8))){
      String line;int total=0;
      while(!closed&&(line=in.readLine())!=null){
       total+=line.length();if(total>256000)break;
       if(line.trim().isEmpty())continue;
       JSONObject e=new JSONObject(line);
       if("done".equals(e.optString("type"))){reply=e.optString("response");break;}
      }
     }
    }
   }catch(Exception unavailable){/* Never echo server bodies or credentials. */}
   finally{if(connection!=null)connection.disconnect();connection=null;}
   final String result=reply==null||reply.isEmpty()?null:reply,error=failure;
   main.post(()->{
    if(closed)return;
    if(!permitted()||!sameConversation()){finish();return;}
    pending.setText(result!=null?result:error);scroll();busy=false;send.setEnabled(true);
    if(result!=null&&audio&&speech!=null)speech.speak(result.substring(0,Math.min(3500,result.length())),TextToSpeech.QUEUE_FLUSH,null,"panel");
   });
  });
 }
 private void finish(){closed=true;stopSelf();}
 @Override public void onDestroy(){
  closed=true;main.removeCallbacksAndMessages(null);
  if(registered)unregisterReceiver(lock);
  if(connection!=null){HttpURLConnection current=connection;if(current!=null)new Thread(current::disconnect).start();}
  network.shutdownNow();hideKeyboard();
  if(avatar!=null)avatar.stopPlayback();
  if(speech!=null){speech.stop();speech.shutdown();}
  if(root!=null&&root.isAttachedToWindow())windows.removeViewImmediate(root);
  session=null;stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
 }
}
