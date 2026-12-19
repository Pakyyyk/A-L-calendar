package cz.al.kalendar;

import android.content.Intent;
import android.nfc.NfcAdapter;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private void convertNfcIntent(Intent intent) {
        if (intent != null
                && NfcAdapter.ACTION_NDEF_DISCOVERED.equals(intent.getAction())
                && intent.getData() != null) {
            intent.setAction(Intent.ACTION_VIEW);
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        convertNfcIntent(getIntent());
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        convertNfcIntent(intent);
        super.onNewIntent(intent);
    }
}