//! FGO's sync, run on this PC from the Updates page (modules/fgo/src/updates/SyncStatus.tsx), the
//! desktop app only: the run itself is modules/fgo/scripts/sync-run.mjs (the sync, the machine English
//! by the Claude installed here, a commit), started in the hub's folder the app was built from
//! (`npm run desktop`), one at a time. Push sends that commit, then the hub's pointer to it.
//! Modules reach these through `host.desktop.invoke` (@reavir/module-contract).

use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;

/// The hub's folder: where the app was built from, with the modules and their scripts.
fn hub_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).parent().expect("src-tauri is in the hub's folder").to_path_buf()
}

fn fgo_dir() -> PathBuf {
    hub_dir().join("modules").join("fgo")
}

/// The run going, if any: one at a time.
#[derive(Default)]
pub struct SyncState(Mutex<Option<Child>>);

/// No console window for what the app runs (Windows).
fn quiet(command: &mut Command) -> &mut Command {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000);
    }
    command
}

/// Runs git in `dir`; its output, or its error in words.
fn git(dir: &Path, args: &[&str]) -> Result<String, String> {
    let output = quiet(Command::new("git").current_dir(dir).args(args))
        .output()
        .map_err(|e| format!("Couldn't run git: {e}"))?;
    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
    } else {
        let said = String::from_utf8_lossy(&output.stderr);
        Err(format!("git {}: {}", args.join(" "), said.trim().lines().last().unwrap_or("failed")))
    }
}

/// Starts a sync of these servants (none: everything Atlas changed). The run records itself
/// (fgo_sync_runs) and writes its output to modules/fgo/.cache/sync-run.log.
#[tauri::command]
pub fn fgo_sync(numbers: Vec<u32>, state: tauri::State<SyncState>) -> Result<(), String> {
    let mut running = state.0.lock().map_err(|_| "The sync's state is unavailable".to_string())?;
    if let Some(child) = running.as_mut() {
        if child.try_wait().map_err(|e| e.to_string())?.is_none() {
            return Err("A sync is already running".into());
        }
    }
    let dir = fgo_dir();
    if !dir.join("scripts").join("sync-run.mjs").exists() {
        return Err(format!("FGO's scripts aren't in {}", dir.display()));
    }
    let cache = dir.join(".cache");
    std::fs::create_dir_all(&cache).map_err(|e| e.to_string())?;
    let log = std::fs::File::create(cache.join("sync-run.log")).map_err(|e| e.to_string())?;
    let log_err = log.try_clone().map_err(|e| e.to_string())?;

    let mut command = Command::new("node");
    command
        .current_dir(&dir)
        .args(["--env-file-if-exists=../../.env", "--env-file-if-exists=.env", "scripts/sync-run.mjs"])
        .stdin(Stdio::null())
        .stdout(log)
        .stderr(log_err);
    if !numbers.is_empty() {
        let list: Vec<String> = numbers.iter().map(u32::to_string).collect();
        command.arg(format!("only={}", list.join(",")));
    }
    let child = quiet(&mut command).spawn().map_err(|e| format!("Couldn't start node: {e}"))?;
    tracing::info!(?numbers, "FGO sync started");
    *running = Some(child);
    Ok(())
}

/// How many of FGO's commits aren't pushed yet (the sync's translations).
#[tauri::command]
pub fn fgo_unpushed() -> Result<u32, String> {
    let count = git(&fgo_dir(), &["rev-list", "--count", "origin/main..main"])?;
    count.parse().map_err(|_| format!("Unexpected answer from git: {count}"))
}

/// Pushes FGO's commits, then commits the hub's pointer to them and pushes it: only that, and not
/// where the hub has other commits of mine not pushed yet (those are mine to push).
#[tauri::command]
pub async fn fgo_push() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let fgo = fgo_dir();
        let hub = hub_dir();
        if git(&fgo, &["branch", "--show-current"])? != "main" {
            return Err("modules/fgo isn't on main".into());
        }
        git(&fgo, &["push", "origin", "main"])?;
        if git(&hub, &["status", "--porcelain", "--", "modules/fgo"])?.is_empty() {
            return Ok("FGO pushed".into());
        }
        if git(&hub, &["rev-list", "--count", "origin/main..main"])? != "0" {
            return Ok("FGO pushed; the hub has other commits not pushed, so its pointer is left to you".into());
        }
        git(&hub, &["commit", "-m", "chore(fgo): the machine English from the sync", "--", "modules/fgo"])?;
        git(&hub, &["push", "origin", "main"])?;
        tracing::info!("FGO and the hub's pointer pushed");
        Ok("FGO and the hub pushed: the web app gets it with this deploy".into())
    })
    .await
    .map_err(|e| e.to_string())?
}
