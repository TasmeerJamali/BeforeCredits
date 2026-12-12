package app.beforecredits.shield;

import android.content.Context;
import android.text.Editable;
import android.text.InputType;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.TextWatcher;
import android.text.style.ForegroundColorSpan;
import android.text.style.RelativeSizeSpan;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.BaseAdapter;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import static app.beforecredits.shield.Look.*;

/** Keep search and Done reachable while recycling just the visible app rows. */
final class AppPicker extends LinearLayout {
    private final List<Choices.App> catalog;
    private final List<Choices.App> matches = new ArrayList<>();
    private final Set<String> selected;
    private final EditText search;
    private final CheckBox selectedOnly;
    private final TextView empty;
    private final Rows rows = new Rows();

    AppPicker(Context context, List<Choices.App> apps, String query, boolean only, Runnable done) {
        super(context);
        catalog = apps;
        selected = Choices.selected(context);
        setOrientation(VERTICAL);
        setBackgroundColor(INK);
        setFocusableInTouchMode(true);
        pad(this, 20, 12);

        LinearLayout header = new LinearLayout(context);
        header.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout title = column(context);
        add(title, text(context, "Choose apps", 23, CREAM, true), 0);
        add(title, text(context, "Changes save instantly", 13, MUTED, false), 3);
        header.addView(title, new LayoutParams(0, WRAP, 1));
        header.addView(button(context, "Done", true, v -> {
            hideKeyboard();
            done.run();
        }), new LayoutParams(WRAP, WRAP));
        add(this, header, 0);

        search = new EditText(context);
        search.setSingleLine();
        search.setHint("Search app or package");
        search.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        search.setImeOptions(EditorInfo.IME_ACTION_SEARCH | EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        search.setOnEditorActionListener((v, action, event) -> {
            if (action != EditorInfo.IME_ACTION_SEARCH) return false;
            hideKeyboard();
            return true;
        });
        search.setTextColor(CREAM);
        search.setHintTextColor(MUTED);
        search.setTextSize(16);
        search.setText(query);
        search.setSelection(query.length());
        add(this, search, 8);

        selectedOnly = new CheckBox(context);
        selectedOnly.setChecked(only);
        selectedOnly.setTextColor(LIME);
        selectedOnly.setMinHeight(dp(context, 48));
        add(this, selectedOnly, 0);

        empty = text(context, "", 16, MUTED, false);
        add(this, empty, 12);
        ListView list = new ListView(context);
        list.setItemsCanFocus(true);
        list.setEmptyView(empty);
        list.setAdapter(rows);
        addView(list, new LayoutParams(MATCH, 0, 1));
        requestFocus();
        selectedOnly.setOnCheckedChangeListener((button, checked) -> filter());
        search.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            public void onTextChanged(CharSequence s, int start, int before, int count) { filter(); }
            public void afterTextChanged(Editable e) {}
        });
        filter();
    }

    String query() { return search.getText().toString(); }
    boolean onlySelected() { return selectedOnly.isChecked(); }

    private void hideKeyboard() {
        getContext().getSystemService(InputMethodManager.class).hideSoftInputFromWindow(getWindowToken(), 0);
        requestFocus();
    }

    private void filter() {
        matches.clear();
        int count = 0;
        String key = query().trim().toLowerCase(Locale.ROOT);
        for (Choices.App app : catalog) {
            boolean checked = selected.contains(app.pkg);
            if (checked) count++;
            if ((!onlySelected() || checked) && app.searchKey.contains(key)) matches.add(app);
        }
        selectedOnly.setText("Selected only  ·  " + count + " of " + catalog.size());
        empty.setText(onlySelected() && count == 0 ? "No apps selected. Turn off Selected only to pick apps."
            : "No matching apps. Try a different search or filter.");
        rows.notifyDataSetChanged();
    }

    private final class Rows extends BaseAdapter {
        @Override public int getCount() { return matches.size(); }
        @Override public Choices.App getItem(int i) { return matches.get(i); }
        @Override public long getItemId(int i) { return i; }

        @Override public View getView(int i, View recycled, ViewGroup parent) {
            Choices.App app = getItem(i);
            CheckBox row = (CheckBox) recycled;
            if (row == null) {
                row = new CheckBox(getContext());
                row.setTextSize(16);
                row.setTextColor(CREAM);
                row.setMinHeight(dp(getContext(), 64));
                pad(row, 6, 8);
            }
            // Never let a recycled listener write back a different package's state.
            row.setOnCheckedChangeListener(null);
            SpannableString label = new SpannableString(app.label + "\n" + app.pkg);
            int start = app.label.length() + 1;
            label.setSpan(new ForegroundColorSpan(MUTED), start, label.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            label.setSpan(new RelativeSizeSpan(.8f), start, label.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            row.setText(label);
            row.setChecked(selected.contains(app.pkg));
            row.setOnCheckedChangeListener((button, checked) -> {
                Choices.choose(getContext(), app.pkg, checked);
                if (checked) selected.add(app.pkg); else selected.remove(app.pkg);
                filter();
            });
            return row;
        }
    }
}
