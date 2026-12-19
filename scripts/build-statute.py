"""Gera o PDF a partir do MESMO HTML exibido e identificado no Estatuto."""
from pathlib import Path
import re,json
from lxml import html as lhtml
from lxml.etree import tostring
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,Table,TableStyle
from reportlab.lib.styles import getSampleStyleSheet,ParagraphStyle
from reportlab.lib.enums import TA_JUSTIFY,TA_LEFT
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
root=Path(__file__).resolve().parents[1]
source=(root/'estatuto-texto.js').read_text()
html=json.loads(re.search(r'export const STATUTE_TEXT = (".*");',source).group(1))
fontroot=Path('/usr/share/fonts/truetype/dejavu')
pdfmetrics.registerFont(TTFont('DejaVu',str(fontroot/'DejaVuSans.ttf')))
pdfmetrics.registerFont(TTFont('DejaVu-Bold',str(fontroot/'DejaVuSans-Bold.ttf')))
pdfmetrics.registerFontFamily('DejaVu',normal='DejaVu',bold='DejaVu-Bold')
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='BodyStatute',fontName='DejaVu',fontSize=9.5,leading=15,alignment=TA_JUSTIFY,spaceAfter=9))
styles.add(ParagraphStyle(name='TitleStatute',fontName='DejaVu-Bold',fontSize=11,leading=16,spaceBefore=14,spaceAfter=9,keepWithNext=True,alignment=TA_LEFT))
styles.add(ParagraphStyle(name='CellStatute',parent=styles['BodyStatute'],fontSize=8,leading=11,alignment=TA_LEFT))
container=lhtml.fragment_fromstring(html,create_parent='div');story=[]
def inner(element):
 return ((element.text or '')+''.join(tostring(child,encoding='unicode',method='html') for child in element)).replace('<br>','<br/>')
for element in container:
 if element.tag=='h3':story.append(Paragraph(inner(element),styles['TitleStatute']))
 elif element.tag=='p':story.append(Paragraph(inner(element),styles['BodyStatute']))
 elif element.tag=='div' and element.find('.//table') is not None:
  rows=[[Paragraph(inner(cell),styles['CellStatute']) for cell in row if cell.tag in ['td','th']] for row in element.findall('.//tr')]
  if not rows:continue
  columns=max(map(len,rows));table=Table(rows,colWidths=[(A4[0]-100)/columns]*columns,repeatRows=1 if element.find('.//thead') is not None else 0,hAlign='LEFT')
  table.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('GRID',(0,0),(-1,-1),0.4,colors.HexColor('#d5dfe1')),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8),('TOPPADDING',(0,0),(-1,-1),8),('BOTTOMPADDING',(0,0),(-1,-1),8)]))
  story.extend([table,Spacer(1,10)])
def footer(canvas,doc):
 canvas.drawImage(str(root/'assets/identidade/assinatura.png'),A4[0]-194,A4[1]-41,width=144,height=35.62,mask='auto')
 canvas.setFont('DejaVu',7);canvas.setFillColor(colors.HexColor('#536b70'));canvas.drawString(50,26,'Pontal da Serra | Revisão de 29/11/2026 | Proposta sujeita à aprovação')
 canvas.drawRightString(A4[0]-50,26,str(doc.page))
pdf=root/'assets/Estatuto_Pontal_da_Serra.pdf'
doc=SimpleDocTemplate(str(pdf),pagesize=A4,leftMargin=50,rightMargin=50,topMargin=38,bottomMargin=47,title='Estatuto do Pontal da Serra - revisão de 29/11/2026',author='Condomínio Pontal da Serra')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
print('PDF atualizado:',pdf)
