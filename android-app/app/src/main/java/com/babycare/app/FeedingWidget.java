package com.babycare.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Shader;
import android.os.SystemClock;
import android.util.Log;
import android.view.View;
import android.webkit.CookieManager;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.ZoneId;
import java.util.Locale;
import java.util.Objects;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class FeedingWidget extends AppWidgetProvider {
    static final String ACTION_RECORD = "com.babycare.app.OPEN_WIDGET_FEEDING";
    private static final String ACTION_REFRESH = "com.babycare.app.REFRESH_FEEDING_WIDGET";
    private static final String TAG = "BabyCareFeedingWidget";
    private static final String PREFS = "babycare_feeding_widget";
    private static final String SIGNED_OUT = "signed_out";
    private static final ExecutorService NETWORK = Executors.newSingleThreadExecutor();

    private static final Object UPDATE_LOCK = new Object();
    private static boolean updateRunning;
    private static boolean refreshAgain;
    private static Bitmap fallbackPortrait;
    private static String cachedAvatarUrl;
    private static Bitmap cachedAvatar;

    static void refresh(Context context) {
        try {
            context.sendBroadcast(new Intent(context, FeedingWidget.class).setAction(ACTION_REFRESH));
        } catch (RuntimeException error) {
            Log.w(TAG, "Could not request widget refresh", error);
        }
    }

    static void setSignedIn(Context context, boolean signedIn) {
        try {
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putBoolean(SIGNED_OUT, !signedIn).apply();
            refresh(context);
        } catch (RuntimeException error) {
            Log.w(TAG, "Could not update widget session", error);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        try {
            if (ACTION_REFRESH.equals(intent.getAction())) {
                scheduleUpdate(context);
            } else {
                super.onReceive(context, intent);
            }
        } catch (RuntimeException | LinkageError error) {
            Log.w(TAG, "Could not handle widget broadcast", error);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        if (ids.length > 0) scheduleUpdate(context);
    }

    private void scheduleUpdate(Context context) {
        Context app = context.getApplicationContext();
        synchronized (UPDATE_LOCK) {
            if (updateRunning) {
                // Merge repeated app launches, login and launcher events into one follow-up.
                refreshAgain = true;
                return;
            }
            updateRunning = true;
        }

        PendingResult pending = goAsync();
        try {
            NETWORK.execute(() -> {
                try {
                    AppWidgetManager manager = AppWidgetManager.getInstance(app);
                    if (manager == null) return;
                    int[] ids = manager.getAppWidgetIds(new ComponentName(app, FeedingWidget.class));
                    if (ids.length > 0) load(app, ids);
                } catch (RuntimeException | LinkageError error) {
                    Log.w(TAG, "Could not update widget", error);
                } finally {
                    boolean retry = finishUpdate();
                    completeBroadcast(pending);
                    if (retry) refresh(app);
                }
            });
        } catch (RuntimeException error) {
            finishUpdate();
            completeBroadcast(pending);
            throw error;
        }
    }

    private static void completeBroadcast(PendingResult pending) {
        if (pending == null) return;
        try {
            pending.finish();
        } catch (RuntimeException error) {
            Log.w(TAG, "Could not finish widget broadcast", error);
        }
    }

    private static boolean finishUpdate() {
        synchronized (UPDATE_LOCK) {
            updateRunning = false;
            boolean retry = refreshAgain;
            refreshAgain = false;
            return retry;
        }
    }

    private static boolean signedOut(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(SIGNED_OUT, false);
    }

    private static void load(Context context, int[] ids) {
        String server = ServerConfig.selectedUrl(context);
        if (server.isBlank()) {
            render(context, ids, null, null, R.string.feeding_widget_setup, null);
            return;
        }

        String endpoint = server + "/api/widget/feeding";
        CookieManager cookies = CookieManager.getInstance();
        String cookie = cookies.getCookie(endpoint);
        if (signedOut(context) || cookie == null || cookie.isBlank()) {
            render(context, ids, null, null, R.string.feeding_widget_login, null);
            return;
        }

        Snapshot snapshot;
        long deadline = SystemClock.elapsedRealtime() + 8_000;
        try {
            snapshot = requestSnapshot(endpoint, cookie, deadline);
            if (snapshot == null) {
                // Old servers may send their SPA entry page instead of a 404 for unknown API routes.
                snapshot = requestSnapshot(server + "/api/feeding-prediction", cookie, deadline);
            }
            if (snapshot == null) snapshot = Snapshot.status(R.string.feeding_widget_server_error);
        } catch (IOException error) {
            snapshot = Snapshot.status(R.string.feeding_widget_connection_error);
        } catch (Exception error) {
            snapshot = Snapshot.status(R.string.feeding_widget_server_error);
        }

        Bitmap avatar = snapshot.statusLabel == 0 ? loadAvatar(server, cookie, deadline) : null;
        if (!signedOut(context) && server.equals(ServerConfig.selectedUrl(context))
            && Objects.equals(cookie, cookies.getCookie(endpoint))) {
            render(context, ids, snapshot.last, snapshot.next, snapshot.statusLabel, avatar);
        }
    }

    private static final class Snapshot {
        final Instant last;
        final Instant next;
        final int statusLabel;

        Snapshot(Instant last, Instant next, int statusLabel) {
            this.last = last;
            this.next = next;
            this.statusLabel = statusLabel;
        }

        static Snapshot status(int label) {
            return new Snapshot(null, null, label);
        }
    }

    // Null means the endpoint is unavailable on this version of the server.
    private static Snapshot requestSnapshot(String endpoint, String cookie, long deadline) throws Exception {
        HttpURLConnection connection = openGet(endpoint, cookie, "application/json", deadline);
        try {
            int status = connection.getResponseCode();
            if (status == HttpURLConnection.HTTP_UNAUTHORIZED) {
                return Snapshot.status(R.string.feeding_widget_login);
            }
            if (status == HttpURLConnection.HTTP_NOT_FOUND) return null;
            if (status != HttpURLConnection.HTTP_OK) {
                return Snapshot.status(R.string.feeding_widget_server_error);
            }

            String contentType = connection.getContentType();
            if (contentType != null && contentType.toLowerCase(Locale.ROOT).startsWith("text/html")) {
                return null;
            }
            JSONObject data = readJson(connection, deadline);
            if (!data.has("lastFeedAt") || !data.has("nextFeedAt")) {
                return Snapshot.status(R.string.feeding_widget_server_error);
            }
            Instant last = readInstant(data, "lastFeedAt");
            Instant next = readInstant(data, "nextFeedAt");
            if (last != null && last.isAfter(Instant.now())) return new Snapshot(null, null, 0);
            return new Snapshot(last, next, 0);
        } finally {
            connection.disconnect();
        }
    }

    private static Bitmap loadAvatar(String server, String cookie, long deadline) {
        try {
            String path;
            HttpURLConnection profile = openGet(server + "/api/profile", cookie, "application/json", deadline);
            try {
                if (profile.getResponseCode() != HttpURLConnection.HTTP_OK) return null;
                JSONObject data = readJson(profile, deadline);
                if (data.isNull("avatar")) return null;
                path = data.optString("avatar", "");
            } finally {
                profile.disconnect();
            }
            if (path.isBlank()) return null;
            URL url = new URL(new URL(server + "/"), path);
            if (!ServerConfig.sameOrigin(url.toString(), server)) return null;
            if (url.toString().equals(cachedAvatarUrl)) return cachedAvatar;

            HttpURLConnection image = openGet(url.toString(), null, "image/*", deadline);
            try {
                if (image.getResponseCode() != HttpURLConnection.HTTP_OK) return null;
                byte[] bytes = readBody(image, 1024 * 1024, deadline);
                BitmapFactory.Options options = new BitmapFactory.Options();
                options.inJustDecodeBounds = true;
                BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
                if (options.outWidth <= 0 || options.outHeight <= 0) return null;
                options.inSampleSize = Integer.highestOneBit(Math.max(1, Math.max(options.outWidth, options.outHeight) / 256));
                options.inJustDecodeBounds = false;
                Bitmap bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
                if (bitmap == null) return null;
                cachedAvatar = roundedPortrait(bitmap);
                cachedAvatarUrl = url.toString();
                return cachedAvatar;
            } finally {
                image.disconnect();
            }
        } catch (Exception ignored) {
            // An unavailable profile image should not hide feeding times.
            return null;
        }
    }

    private static HttpURLConnection openGet(String endpoint, String cookie, String accept, long deadline) throws IOException {
        long remaining = deadline - SystemClock.elapsedRealtime();
        if (remaining < 100) throw new SocketTimeoutException("Widget refresh timed out");
        int connectTimeout = (int) Math.min(2_500, remaining / 3);
        HttpURLConnection connection = (HttpURLConnection) new URL(endpoint).openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setUseCaches(false);
        connection.setConnectTimeout(connectTimeout);
        connection.setReadTimeout((int) Math.min(4_000, remaining - connectTimeout));
        connection.setRequestProperty("Accept", accept);
        if (cookie != null) connection.setRequestProperty("Cookie", cookie);
        return connection;
    }

    private static JSONObject readJson(HttpURLConnection connection, long deadline) throws Exception {
        return new JSONObject(new String(readBody(connection, 128 * 1024, deadline), StandardCharsets.UTF_8));
    }

    private static byte[] readBody(HttpURLConnection connection, int maxBytes, long deadline) throws IOException {
        try (InputStream input = connection.getInputStream(); ByteArrayOutputStream body = new ByteArrayOutputStream()) {
            byte[] chunk = new byte[4096];
            int count;
            while ((count = input.read(chunk)) != -1) {
                if (SystemClock.elapsedRealtime() >= deadline) throw new SocketTimeoutException("Widget refresh timed out");
                if (body.size() + count > maxBytes) throw new IOException("Widget response too large");
                body.write(chunk, 0, count);
            }
            return body.toByteArray();
        }
    }

    private static Instant readInstant(JSONObject data, String key) {
        return data.isNull(key) ? null : Instant.parse(data.optString(key));
    }

    private static void render(Context context, int[] ids, Instant last, Instant next, int statusLabel, Bitmap avatar) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.feeding_widget_with_countdown);
        if (avatar == null) {
            if (fallbackPortrait == null) {
                fallbackPortrait = roundedPortrait(BitmapFactory.decodeResource(context.getResources(), R.drawable.feeding_widget_baby));
            }
            avatar = fallbackPortrait;
        }
        views.setImageViewBitmap(R.id.feeding_widget_portrait, avatar);
        Intent intent = new Intent(context, MainActivity.class).setAction(ACTION_RECORD)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent open = PendingIntent.getActivity(context, 9_801, intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.feeding_widget_record, open);
        Intent retry = new Intent(context, FeedingWidget.class).setAction(ACTION_REFRESH);
        views.setOnClickPendingIntent(R.id.feeding_widget_timing, PendingIntent.getBroadcast(
            context, 9_802, retry, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        ));

        boolean hasLast = last != null && statusLabel == 0;
        views.setViewVisibility(R.id.feeding_widget_elapsed, hasLast ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.feeding_widget_last_status, hasLast ? View.GONE : View.VISIBLE);
        if (hasLast) {
            long elapsed = Math.max(0, System.currentTimeMillis() - last.toEpochMilli());
            views.setChronometer(R.id.feeding_widget_elapsed, SystemClock.elapsedRealtime() - elapsed, null, true);
        } else {
            views.setChronometer(R.id.feeding_widget_elapsed, SystemClock.elapsedRealtime(), null, false);
            views.setTextViewText(R.id.feeding_widget_last_status, context.getString(
                statusLabel == 0 ? R.string.feeding_widget_empty : statusLabel));
        }

        Instant now = Instant.now();
        String nextLabel;
        if (statusLabel != 0) {
            nextLabel = context.getString(R.string.feeding_widget_placeholder);
        } else if (next == null) {
            nextLabel = context.getString(R.string.feeding_widget_no_prediction);
        } else {
            ZoneId zone = ZoneId.systemDefault();
            ZonedDateTime nextLocal = next.atZone(zone);
            boolean sameDay = nextLocal.toLocalDate().equals(now.atZone(zone).toLocalDate());
            nextLabel = nextLocal.format(DateTimeFormatter.ofPattern(sameDay ? "HH:mm" : "M/d HH:mm"));
        }
        views.setTextViewText(R.id.feeding_widget_next_value, nextLabel);

        boolean hasNext = statusLabel == 0 && next != null;
        long remaining = hasNext ? next.toEpochMilli() - now.toEpochMilli() : 0;
        boolean countingDown = remaining > 0;
        views.setViewVisibility(R.id.feeding_widget_countdown, countingDown ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.feeding_widget_overdue, hasNext && !countingDown ? View.VISIBLE : View.GONE);
        views.setChronometerCountDown(R.id.feeding_widget_countdown, true);
        views.setChronometer(R.id.feeding_widget_countdown, SystemClock.elapsedRealtime() + Math.max(0, remaining),
            context.getString(R.string.feeding_widget_countdown_format), countingDown);

        AppWidgetManager.getInstance(context).updateAppWidget(ids, views);
    }

    // Pre-clip the image so different launchers render the same rounded corners.
    private static Bitmap roundedPortrait(Bitmap source) {
        int size = 192;
        float scale = (float) size / Math.min(source.getWidth(), source.getHeight());
        Matrix centerCrop = new Matrix();
        centerCrop.setScale(scale, scale);
        centerCrop.postTranslate((size - source.getWidth() * scale) / 2, (size - source.getHeight() * scale) / 2);
        BitmapShader shader = new BitmapShader(source, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
        shader.setLocalMatrix(centerCrop);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        paint.setShader(shader);
        Bitmap rounded = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        float radius = size * 0.22f;
        new Canvas(rounded).drawRoundRect(0, 0, size, size, radius, radius, paint);
        return rounded;
    }
}
