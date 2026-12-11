package dev.liaai.mobile;
import android.app.*;import android.os.*;import android.content.*;import android.widget.*;import android.view.*;import android.text.InputFilter;
public class QuestionActivity extends Activity {
 @Override public void onCreate(Bundle b){super.onCreate(b);
  if(!CaptureService.isActive()){Toast.makeText(this,"Abra a LIA e autorize a tela primeiro.",Toast.LENGTH_LONG).show();finishAndRemoveTask();return;}
  final boolean visual="ask".equals(getIntent().getAction());
  LinearLayout root=new LinearLayout(this);root.setOrientation(1);root.setPadding(20,20,20,20);
  TextView title=new TextView(this);title.setText(visual?"Perguntar sobre a tela":"Conversar com LIA");title.setTextSize(19);root.addView(title);
  TextView note=new TextView(this);note.setText(visual?"Ao enviar, este painel fecha. Uma captura será enviada após 3 segundos. Evite dados privados.":"Esta pergunta não envia imagem.");root.addView(note);
  EditText input=new EditText(this);input.setHint("Digite ou use o microfone do teclado");input.setFilters(new InputFilter[]{new InputFilter.LengthFilter(2000)});root.addView(input,new LinearLayout.LayoutParams(-1,-2));
  Button send=new Button(this);send.setText(visual?"Autorizar captura e enviar":"Enviar");send.setOnClickListener(v->{String q=input.getText().toString().trim();if(q.isEmpty())return;if(!CaptureService.isActive()){finishAndRemoveTask();return;}startService(new Intent(this,CaptureService.class).setAction(visual?"ask":"talk").putExtra("explicit_question",q));finishAndRemoveTask();});root.addView(send);
  Button cancel=new Button(this);cancel.setText("Cancelar");cancel.setOnClickListener(v->finishAndRemoveTask());root.addView(cancel);setContentView(root);
  getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);input.requestFocus();
 }
}
