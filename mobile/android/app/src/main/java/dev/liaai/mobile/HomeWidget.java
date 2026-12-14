package dev.liaai.mobile;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

public final class HomeWidget extends AppWidgetProvider {
 @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
  for(int id : ids) {
   RemoteViews card = new RemoteViews(context.getPackageName(), R.layout.lia_home);
   Intent chat = new Intent(context,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
   Intent avatar = new Intent(context,AvatarActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
   PendingIntent open = PendingIntent.getActivity(context,21,chat,PendingIntent.FLAG_IMMUTABLE);
   card.setOnClickPendingIntent(R.id.home_face,open);
   card.setOnClickPendingIntent(R.id.home_chat,open);
   card.setOnClickPendingIntent(R.id.home_avatar,PendingIntent.getActivity(context,22,avatar,PendingIntent.FLAG_IMMUTABLE));
   manager.updateAppWidget(id,card);
  }
 }
}
