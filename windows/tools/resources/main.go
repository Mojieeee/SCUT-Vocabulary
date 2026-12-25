package main

import (
	"github.com/tc-hib/winres"
	"github.com/tc-hib/winres/version"
	"image/png"
	"log"
	"os"
)

func check(err error) {
	if err != nil {
		log.Fatal(err)
	}
}

func main() {
	const name = "SCUT 词汇练习"
	in, err := os.Open(os.Args[1])
	check(err)
	img, err := png.Decode(in)
	check(err)
	check(in.Close())
	if img.Bounds().Dx() != img.Bounds().Dy() {
		log.Fatal("应用图标必须为正方形")
	}
	icon, err := winres.NewIconFromResizedImage(img, []int{256, 128, 64, 48, 40, 32, 24, 20, 16})
	check(err)
	rs := winres.ResourceSet{}
	check(rs.SetIcon(winres.ID(1), icon))
	rs.SetManifest(winres.AppManifest{
		Description:         name,
		Compatibility:       winres.Win10AndAbove,
		ExecutionLevel:      winres.AsInvoker,
		DPIAwareness:        winres.DPIPerMonitorV2,
		LongPathAware:       true,
		UseCommonControlsV6: true,
	})
	var v version.Info
	check(v.Set(version.LangNeutral, version.ProductName, name))
	check(v.Set(version.LangNeutral, version.FileDescription, name))
	v.SetProductVersion("2.1.0.0")
	v.SetFileVersion("2.1.0.0")
	rs.SetVersionInfo(v)
	out, err := os.Create(os.Args[2])
	check(err)
	check(rs.WriteObject(out, winres.ArchAMD64))
	check(out.Close())
}
