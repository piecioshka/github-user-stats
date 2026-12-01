# Regenerate with GITHUB_TOKEN set, so recent activity matches the profile graph:
# vhs docs/demo.tape
Output docs/demo.gif

Set Shell "bash"
Set FontSize 18
Set Width 1000
Set Height 900
Set Padding 20
Set Theme "Catppuccin Mocha"
Set TypingSpeed 60ms

Hide
Type "alias github-user-stats='node bin/cli.js'"
Enter
# Warm the disk cache so the recording shows the report, not the wait.
Type "github-user-stats piecioshka > /dev/null && clear"
Enter
Sleep 15s
Show

Sleep 500ms
Type "github-user-stats piecioshka"
Sleep 500ms
Enter
Sleep 5s
