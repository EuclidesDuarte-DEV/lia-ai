package dev.liaai.mobile;
import android.app.*;import android.os.*;import android.content.*;import android.widget.*;import android.view.*;import android.text.InputFilter;
public class QuestionActivity extends Activity {
 private VisionControls vision;
 private EditText input;
 private android.webkit.WebView chat;
 private void openChat(){
  if(getSystemService(KeyguardManager.class).isDeviceLocked()){finishAndRemoveTask();return;}
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
  chat=new android.webkit.WebView(this);
  chat.getSettings().setJavaScriptEnabled(true);
  chat.getSettings().setDomStorageEnabled(true);
  chat.getSettings().setAllowFileAccess(false);
  chat.getSettings().setAllowContentAccess(false);
  vision=new VisionControls(this,chat);
  chat.setWebViewClient(new android.webkit.WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(android.webkit.WebView view,android.webkit.WebResourceRequest request){
    return !MainActivity.trusted(request.getUrl().toString());
   }
  });
  LinearLayout root=new LinearLayout(this);
  root.setOrientation(LinearLayout.VERTICAL);
  Button close=new Button(this);close.setText("Fechar conversa");close.setOnClickListener(v->finishAndRemoveTask());
  root.addView(close);root.addView(chat,new LinearLayout.LayoutParams(-1,0,1));setContentView(root);
  getWindow().setLayout(ViewGroup.LayoutParams.MATCH_PARENT,(int)(getResources().getDisplayMetrics().heightPixels*0.78));
  getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
  String thread=getSharedPreferences("companion",MODE_PRIVATE).getString("thread","");
  chat.loadUrl("https://"+MainActivity.HOST+"/conversar?companhia=1"+(MainActivity.validThread(thread)?"&chat="+thread:""));
 }
 @Override protected void onDestroy(){if(vision!=null)vision.close();
  if(chat!=null){chat.stopLoading();((ViewGroup)chat.getParent()).removeView(chat);chat.destroy();chat=null;}
  super.onDestroy();
 }
 @Override public void onCreate(Bundle b){super.onCreate(b);
  if(!CaptureService.isActive() && "talk".equals(getIntent().getAction())){openChat();return;}
  if(!CaptureService.isActive()){Toast.makeText(this,"Abra a LIA e autorize a tela primeiro.",Toast.LENGTH_LONG).show();finishAndRemoveTask();return;}
  final boolean visual="ask".equals(getIntent().getAction());
  LinearLayout root=new LinearLayout(this);root.setOrientation(1);root.setPadding(20,20,20,20);
  TextView title=new TextView(this);title.setText(visual?"Perguntar sobre a tela":"Conversar com LIA");title.setTextSize(19);root.addView(title);
  TextView note=new TextView(this);note.setText(visual?"Ao enviar, este painel fecha. Uma captura será enviada após 3 segundos. Evite dados privados.":"Esta pergunta não envia imagem.");root.addView(note);
  input=new EditText(this);input.setHint("Digite ou use o microfone do teclado");input.setFilters(new InputFilter[]{new InputFilter.LengthFilter(2000)});root.addView(input,new LinearLayout.LayoutParams(-1,-2));
  Button send=new Button(this);send.setText(visual?"Autorizar captura e enviar":"Enviar");send.setOnClickListener(v->{String q=input.getText().toString().trim();if(q.isEmpty())return;if(!CaptureService.isActive()){finishAndRemoveTask();return;}startService(new Intent(this,CaptureService.class).setAction(visual?"ask":"talk").putExtra("explicit_question",q));finishAndRemoveTask();});root.addView(send);
  Button dictate=new Button(this);dictate.setText("Ditar pergunta");dictate.setOnClickListener(v->{
   Intent voice=new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
   voice.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL,android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
   voice.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE,"pt-BR");
   voice.putExtra(android.speech.RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
   try{startActivityForResult(voice,12);}catch(ActivityNotFoundException ex){Toast.makeText(this,"Ditado indisponível. Use o teclado.",Toast.LENGTH_SHORT).show();}
  });root.addView(dictate);
  Button cancel=new Button(this);cancel.setText("Cancelar");cancel.setOnClickListener(v->finishAndRemoveTask());root.addView(cancel);setContentView(root);
  getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);input.requestFocus();
 }
 @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){
  super.onRequestPermissionsResult(request,permissions,results);
  if(request==VisionControls.CAMERA&&vision!=null)vision.cameraResult(results);
 }
 @Override protected void onActivityResult(int request,int code,Intent data){
  super.onActivityResult(request,code,data);
  if(request==VisionControls.PICK&&vision!=null){vision.fileResult(code,data);return;}
  if(request!=12||code!=RESULT_OK||data==null)return;
  java.util.ArrayList<String> words=data.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS);
  if(words!=null&&!words.isEmpty())input.setText(words.get(0));
 }
}
