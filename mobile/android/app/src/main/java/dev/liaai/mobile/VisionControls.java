package dev.liaai.mobile;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import java.util.ArrayList;

// Use Android's picker, never request access to the whole photo library.
final class VisionControls extends WebChromeClient {
    static final int CAMERA = 83, PICK = 84;
    private final Activity activity;
    private final WebView web;
    private PermissionRequest camera;
    private AlertDialog prompt;
    private ValueCallback<Uri[]> chooser;
    private boolean multiple;
    private String originalPage;
    private boolean waitingForCamera;

    VisionControls(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        web.setWebChromeClient(this);
    }

    private boolean trusted() {
        return !activity.isFinishing() && !activity.isDestroyed()
            && MainActivity.trusted(web.getUrl()) && "/conversar".equals(Uri.parse(web.getUrl()).getPath());
    }

    @Override public void onPermissionRequest(PermissionRequest request) {
        String[] resources = request.getResources();
        if (!trusted() || camera != null || waitingForCamera || request.getOrigin() == null
            || !MainActivity.trusted(request.getOrigin().toString())
            || resources.length != 1 || !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resources[0])) {
            request.deny();
            return;
        }
        camera = request;
        prompt = new AlertDialog.Builder(activity)
            .setTitle("Usar a câmera nesta pergunta?")
            .setMessage("A prévia fica neste aparelho. Você poderá revisar a imagem antes de enviar.")
            .setNegativeButton("Cancelar", (d,which) -> finishCamera(false))
            .setOnCancelListener(d -> finishCamera(false))
            .setPositiveButton("Abrir câmera", (d,which) -> {
                if (camera != request || !trusted()) { finishCamera(false); return; }
                if (activity.checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    finishCamera(true);
                } else {
                    waitingForCamera = true;
                    activity.requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA);
                }
            }).show();
    }

    void cameraResult(int[] results) {
        waitingForCamera = false;
        finishCamera(results.length == 1 && results[0] == PackageManager.PERMISSION_GRANTED);
    }

    private void finishCamera(boolean ok) {
        PermissionRequest request = camera;
        camera = null;
        if (prompt != null) { prompt.dismiss(); prompt = null; }
        if (request == null) return;
        if (ok && trusted()) request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else request.deny();
    }

    @Override public void onPermissionRequestCanceled(PermissionRequest request) {
        if (request == camera) { camera = null; finishCamera(false); }
    }

    @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
        if (!trusted() || chooser != null || view != web || params.getMode() == FileChooserParams.MODE_SAVE) return false;
        multiple = params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
        boolean photos = params.getAcceptTypes().length > 0;
        for (String type : params.getAcceptTypes()) photos &= type.startsWith("image/");
        Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(photos ? "image/*" : "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple);
        if (!photos) pick.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"image/*", "text/plain", "text/markdown",
            "application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
        originalPage = web.getUrl();
        chooser = callback;
        try { activity.startActivityForResult(pick, PICK); }
        catch (RuntimeException unavailable) { fileResult(Activity.RESULT_CANCELED,null); }
        return true;
    }

    void fileResult(int result, Intent data) {
        ValueCallback<Uri[]> callback = chooser;
        chooser = null;
        if (callback == null) return;
        ArrayList<Uri> files = new ArrayList<>();
        if (result == Activity.RESULT_OK && data != null && trusted() && originalPage.equals(web.getUrl())) {
            if (multiple && data.getClipData() != null) {
                for (int i=0; i<Math.min(data.getClipData().getItemCount(),16); i++)
                    addChosen(files,data.getClipData().getItemAt(i).getUri());
            } else addChosen(files,data.getData());
        }
        callback.onReceiveValue(files.isEmpty() ? null : files.toArray(new Uri[0]));
    }

    private void addChosen(ArrayList<Uri> files, Uri uri) {
        if (uri == null || !"content".equals(uri.getScheme()) || uri.getAuthority() == null) return;
        if (activity.checkUriPermission(uri, android.os.Process.myPid(), android.os.Process.myUid(),
              Intent.FLAG_GRANT_READ_URI_PERMISSION) != PackageManager.PERMISSION_GRANTED) return;
        files.add(uri);
    }

    void close() {
        finishCamera(false);
        fileResult(Activity.RESULT_CANCELED,null);
        web.setWebChromeClient(null);
    }
}
