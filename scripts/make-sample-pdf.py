import sys
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak
from reportlab.lib.styles import getSampleStyleSheet
s = getSampleStyleSheet()
pages = [
 ("Cardiac Cycle: Sample Lecture", [
  "This short sample lecture is authored for the MEDQUEST reader demo. It is not an official university handout.",
  "The cardiac cycle is the sequence of pressure and volume changes in the heart during one beat. Each cycle has a period of contraction, called systole, and a period of relaxation, called diastole.",
  "At a resting heart rate of 75 beats per minute, one cycle lasts about 0.8 seconds. Diastole occupies roughly two thirds of that time, which is why a fast heart rate shortens filling first."]),
 ("1. Ventricular filling", [
  "During diastole the atrioventricular valves are open. Blood flows from the atria into the ventricles because atrial pressure is slightly higher than ventricular pressure.",
  "Most filling is passive. Atrial contraction at the end of diastole adds the final part of the end-diastolic volume, often called the atrial kick.",
  "Exam point: loss of the atrial kick, as in atrial fibrillation, matters most when the ventricle is stiff and depends on late filling."]),
 ("2. Isovolumetric contraction", [
  "Ventricular contraction raises ventricular pressure above atrial pressure, so the mitral and tricuspid valves close. Closure of these valves is associated with the first heart sound, S1.",
  "Until ventricular pressure exceeds aortic pressure, the aortic valve stays closed. With both valves closed, blood cannot enter or leave, so volume stays constant while pressure rises steeply.",
  "Common trap: isovolumetric means constant volume, not constant pressure."]),
 ("3. Ejection", [
  "When left ventricular pressure exceeds aortic pressure, the aortic valve opens and blood is ejected. Volume falls from the end-diastolic volume toward the end-systolic volume.",
  "Stroke volume is end-diastolic volume minus end-systolic volume. Ejection fraction is stroke volume divided by end-diastolic volume, normally above about 55 percent.",
  "Clinical correlation: a reduced ejection fraction is a key finding in systolic heart failure."]),
 ("4. Isovolumetric relaxation", [
  "As the ventricle relaxes, its pressure falls below aortic pressure and the aortic valve closes. Closure of the aortic and pulmonary valves is associated with the second heart sound, S2.",
  "Both valves are closed again, so volume stays constant while pressure falls. When ventricular pressure drops below atrial pressure, the mitral valve opens and filling starts again.",
  "Revise: draw the pressure-volume loop and label the four phases and the four valve events."]),
]
doc = SimpleDocTemplate(sys.argv[1], pagesize=A4, title="Cardiac Cycle: Sample Lecture", author="MEDQUEST demo")
story = []
for i,(h,ps) in enumerate(pages):
  story.append(Paragraph(h, s['Title'] if i==0 else s['Heading1']))
  for p in ps:
    story.append(Spacer(1,8)); story.append(Paragraph(p, s['BodyText']))
  if i < len(pages)-1: story.append(PageBreak())
doc.build(story)
