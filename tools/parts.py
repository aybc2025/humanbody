# Which source pieces make up each part of the app, with colour and detail.
# id: (layer, [regex on Z-Anatomy names], [regex on reference atlas names or paths], base colour sRGB, HD triangles, kind)
B='#e6dcc3'; M='#9c342d'
P={
 'skin':('skin',[],[r'_skin$'],'#c99b80',90,'skin'),
 # bones
 'skull':('bone',[r'(Frontal|Occipital|Parietal|Temporal|Sphenoid|Ethmoid|Zygomatic|Nasal|Lacrimal|Palatine|Inferior nasal concha) bone',r'Inferior nasal concha',r'Maxilla|Vomer'],[],B,26,'bone'),
 'jaw':('bone',[r'Mandible'],[],B,5,'bone'),'teeth':('bone',[r'(Upper|Lower) .*(incisor|canine|molar)'],[],'#f4f0e6',12,'tooth'),
 'neckbones':('bone',[r'Atlas|Axis|Vertebra C'],[],B,11,'bone'),'chestbones':('bone',[r'Vertebra T'],[],B,18,'bone'),'lowback':('bone',[r'Vertebra L'],[],B,11,'bone'),
 'discs':('bone',[],[r'interverterbral_dis|intervertebral_dis'],'#b9c4c2',9,'cart'),
 'sacrum':('bone',[r'Sacrum|Coccyx'],[],B,7,'bone'),'ribs':('bone',[r'\w+ rib\.',r'Costal cartilage'],[],B,34,'bone'),'sternum':('bone',[r'Body of sternum|Manubrium|Xiphoid'],[],B,5,'bone'),
 'collarbone':('bone',[r'Clavicle'],[],B,3,'bone'),'shoulderblade':('bone',[r'Scapula'],[],B,9,'bone'),'humerus':('bone',[r'Humerus'],[],B,6,'bone'),'radius':('bone',[r'Radius'],[],B,3,'bone'),'ulna':('bone',[r'Ulna\.'],[],B,3,'bone'),
 'handbones':('bone',[r'.*(finger of hand|metacarpal bone)',r'Scaphoid|Lunate|Triquetrum|Pisiform|Trapezium|Trapezoid|Capitate|Hamate'],[],B,16,'bone'),
 'pelvis':('bone',[r'Hip bone'],[],B,9,'bone'),'femur':('bone',[r'Femur'],[],B,8,'bone'),'kneecap':('bone',[r'Patella'],[],B,1,'bone'),'tibia':('bone',[r'Tibia\.'],[],B,5,'bone'),'fibula':('bone',[r'Fibula\.'],[],B,3,'bone'),
 'footbones':('bone',[r'.*(finger of foot|metatarsal bone|cuneiform bone)',r'Calcaneus|Talus|Cuboid|Navicular|Sesamoid'],[],B,18,'bone'),
 # muscles
 'mface':('muscle',[r'(Orbital|Palpebral) part of orb|Orbicularis|Frontalis|Occipitalis|Epicranial|Temporoparietalis|Zygomatic(us)|Risorius|Bucinator|Mentalis|Procerus|Nasalis|Corrugator|Depressor|Levator (anguli|labii|nasol)|Platysma'],[],M,24,'muscle'),
 'mjaw':('muscle',[r'(Deep|Superficial) part of masseter|Temporalis|.*pterygoid muscle'],[],M,7,'muscle'),
 'mneck':('muscle',[r'Sternocleido|.*digastric|Mylohyoid|Geniohyoid|Stylohyoid|Sternohyoid|Sternothyroid|Thyrohyoid|Omohyoid|Scalenus|Longus c|Splenius|Obliquus|Rectus (post|ant|lat)|Levator scap|.*pharyngeal constr|Hyoid bone|Genioglossus|Hyoglossus|Stylophar|Palatophar'],[],M,22,'muscle'),
 'mtrap':('muscle',[r'.*trapezius'],[],M,11,'muscle'),'mdelt':('muscle',[r'.*deltoid muscle'],[],M,10,'muscle'),'mpec':('muscle',[r'.*[Pp]ectoralis (major|minor)|Subclavius'],[],M,11,'muscle'),
 'mrotator':('muscle',[r'Supraspin|Infraspin|Subscap|Teres|Rhomboid'],[],M,12,'muscle'),'mserratus':('muscle',[r'Serratus'],[],M,12,'muscle'),'mlat':('muscle',[r'Latissimus'],[],M,11,'muscle'),
 'mbiceps':('muscle',[r'.*biceps brachii|Brachialis|Coracobrachialis'],[],M,8,'muscle'),'mtriceps':('muscle',[r'.*triceps brachii|Anconeus'],[],M,8,'muscle'),
 'mforearm':('muscle',[r'Brachioradialis|.*extensor carpi|Extensor (carpi|digitorum\.|digiti minimi|indicis|pollicis)|.*flexor carpi|Flexor (carpi radialis|digitorum prof|pollicis longus)|.*flexor digitorum superficialis|Palmaris longus|.*[Pp]ronator|Supinator|Abductor pollicis longus'],[],M,34,'muscle'),
 'mhand':('muscle',[r'.*(muscles? of hand|minimi of hand|pollicis brevis|adductor pollicis|Opponens pollicis|[Pp]almar interossei)',r'Palmar apon'],[],M,12,'muscle'),
 'mabs':('muscle',[r'Rectus abdominis|Pyramidalis|Linea alba'],[],M,20,'muscle'),'moblique':('muscle',[r'(External|Internal) abdominal oblique|Transversus abdominis'],[],M,40,'muscle'),
 'mintercostal':('muscle',[r'(External|Internal|Innermost) intercostal|Transversus thoracis'],[],M,26,'muscle'),'diaphragm':('muscle',[r'Diaphragm$'],[],'#a5443a',7,'muscle'),
 'mback':('muscle',[r'Iliocost|Longissimus|Spinalis|Semispinalis|Multifidus|Rotatores|Interspin|Quadratus lumb|Levatores'],[],M,34,'muscle'),
 'mpsoas':('muscle',[r'Psoas|Iliacus'],[],M,6,'muscle'),'mpelvic':('muscle',[r'Pubo|Iliococc|Coccygeus|External anal'],[],M,6,'muscle'),
 'mglute':('muscle',[r'Gluteus|Piriformis musc|.*gemellus|Obturator (ext|int)|Quadratus femoris|Tensor fasc|Iliotibial'],[],M,24,'muscle'),
 'mquad':('muscle',[r'Rectus femoris|Vastus|Sartorius'],[],M,20,'muscle'),'mham':('muscle',[r'.*biceps femoris|Semitend|Semimemb'],[],M,14,'muscle'),'madd':('muscle',[r'Adductor (brevis|longus|magnus)|.Adductor minimus|Gracilis|Pectineus'],[],M,12,'muscle'),
 'mcalf':('muscle',[r'.*head of gastroc|Soleus|Plantaris|Popliteus|Tibialis post|Flexor (digitorum|hallucis) longus|Calcaneal tendon'],[],M,20,'muscle'),
 'mshin':('muscle',[r'Tibialis ant|Extensor (digitorum|hallucis) longus|Tendon of extensor|Fibularis (long|brev|tert)'],[],M,14,'muscle'),
 'mfoot':('muscle',[r'.*(hallucis brevis|muscles of foot|minimi of foot|adductor hallucis)|Abductor hallucis|Plantar (inter|apon)|Quadratus plantae|.Opponens digiti minimi muscle of foot|Flexor digitorum brevis|Extensor digitorum brevis'],[],M,14,'muscle'),
 # nerves and senses
 'cerebrum':('organ',[],['@brain'],'#d9a79a',70,'brain'),'cerebellum':('organ',[],['@cbl'],'#c98f84',16,'brain'),'brainstem':('organ',[],['@stem'],'#d8b99c',8,'organ'),
 'pituitary':('organ',[r'Adenohyp|Neurohyp|Pineal'],[],'#d98f5c',1.5,'organ'),
 'spinalcord':('organ',[],[r'/VH_\w_spinal_cord'],'#e6cf74',14,'nerve'),'nerves':('nerve',['@n'],[r'optic_nerve|optic_chiasm'],'#e2c44e',75,'nerve'),
 'eyes':('organ',[],[r'_(sclera|cornea|iris|lens|pupil)_[LR]|/VH_\w_ocular_muscles'],'#f1ede4',14,'eye'),'innerear':('organ',[r'Cochlea\.|Vestibule|Tympanic|Malleus|Incus|Stapes'],[],'#c9a5d8',6,'organ'),
 # circulation
 'heart':('organ',[],[r'cardiac_chamber',r'(cardiac|coronary|marginal|descending|diagonal)_(artery|branch)|diagonal_branch|left_marginal|coronary_sinus|cardiac_vein|posterior_vein_of_left'],'#a52a2a',44,'heart'),
 'aorta':('vessel',[],[r'aorta|aortic_arch|brachiocephalic_artery|common_carotid|subclavian_artery'],'#c22a26',10,'artery'),
 'cava':('vessel',[],[r'vena_cava|brachiocephalic_vein'],'#3a56a8',8,'vein'),
 'pulmonary':('vessel',[],[r'pulmonary_(artery|vein|trunk)'],'#7a4fa0',8,'vein'),
 'arteries':('vessel',['@a'],[r'arteries_of_(large|spleen|liver|kidney|gall)|uterine_artery'],'#c9302b',75,'artery'),'veins':('vessel',['@v'],[r'veins_of_(large|spleen|liver|kidney|gall)|uterine_vein'],'#3f5fb5',65,'vein'),
 # breathing
 'nose':('organ',[r'Mucosa of nasal|Naso(ph)|Orophar|.*nasal septal|.*alar cart|Lateral process of nasal|Nasal septal|Nasopharynx'],[],'#cf8f8a',2,'organ'),
 'larynx':('organ',[],[r'/VH_\w_larynx|muscles_of_larynx'],'#b9cdd0',9,'cart'),'trachea':('organ',[],[r'trachea_of_resp|_trachea',r'main_bronchi'],'#b5cdd2',14,'cart'),'bronchi':('organ',[],[r'tracheobronchial_tree/VH_\w_bronchi(?!.*main)'],'#c3d6da',34,'cart'),
 'lungs':('organ',[],[r'_lungs/'],'#c98a86',22,'lung'),
 # digestion
 'tongue':('organ',[],[r'_mouth/VH_\w_tongue'],'#c4605c',7,'organ'),'salivary':('organ',[],[r'major_salivary'],'#d9b27a',4,'organ'),'palate':('organ',[],[r'secondary_palate|mouth_floor'],'#c9706a',7,'organ'),
 'esophagus':('organ',['@eso'],[],'#c58a72',3,'organ'),'stomach':('organ',[r'Stomach'],[],'#c87f6b',6,'organ'),'liver':('organ',[],[r'couinaud|(left|right)_lobe_of_liver'],'#7e2f26',16,'wet'),
 'gallbladder':('organ',[],[r'_gallbladder_|biliary_tree|gallbladder_'],'#5f8f4a',6,'wet'),'pancreas':('organ',[],[r'_pancreas$|/VH_\w_pancreas'],'#d8a868',7,'organ'),
 'smallint':('organ',[],[r'_small_intestine'],'#d49a86',26,'wet'),'colon':('organ',[],[r'_colon/|_colon$|caecum'],'#b97a68',18,'wet'),'appendix':('organ',[],[r'vermiform_appendix'],'#c96a54',1.5,'wet'),'rectum':('organ',[],[r'_rectum'],'#a9614f',2,'wet'),
 'omentum':('fat',[],[r'_omentum|epiploic'],'#e3c27a',14,'fat'),
 # urinary, glands, defence
 'kidneys':('organ',[],[r'kidney_capsule|hilum_of_kidney'],'#8a3a30',10,'wet'),'ureters':('organ',[],[r'renal_pelvis_ureter'],'#d8b86a',8,'organ'),'bladder':('organ',[],[r'_urinary_bladder'],'#d9a25f',7,'wet'),'urethra':('organ',[r'Urethra'],[r'prostatic_urethra'],'#d9b878',2,'organ'),
 'adrenals':('organ',[r'Suprarenal'],[],'#e0a63f',4,'organ'),'thyroid':('organ',[r'Thyroid gland|.*parathyroid'],[],'#b5483a',2,'wet'),
 'thymus':('organ',[],[r'_thymus'],'#d8a79a',3,'organ'),'spleen':('organ',[],[r'_lymphatic_system/VH_\w_spleen'],'#6e2a3a',5,'wet'),'tonsils':('organ',[],[r'palatine_tonsil'],'#c9726c',2,'organ'),'nodes':('node',['@ln'],[],'#7fb069',16,'node'),
 # reproduction
 'breasts':('breast',[],[r'mammary_(lobes|gland)|lactiferous|_fat_[LR]$'],'#e2b98a',20,'breast'),'uterus':('organ',[],[r'_uterus/|_uterus$|_cervix'],'#b8565a',9,'wet'),'tubes':('organ',[],[r'_fallopian_tube'],'#cf7f7c',7,'organ'),'ovaries':('organ',[],[r'_ovary$'],'#e3c6b0',2,'organ'),'vagina':('organ',[],[r'_vagina'],'#c26a6a',4,'organ'),
 'prostate':('organ',[],[r'_prostate_gland'],'#b98a6a',6,'organ'),'vesicles':('organ',[],[r'seminal_vesicle'],'#d6b48c',4,'organ'),'vas':('organ',[r'Ductus def'],[],'#e0cfa8',4,'organ'),'testes':('organ',[r'Testis|Epididymis'],[],'#e0c4ae',2,'organ'),'penis':('organ',[r'Corpus (cav|spon)|Glans'],[],'#c08478',4,'organ'),
}
FEM={'breasts','uterus','tubes','ovaries','vagina'}; MAL={'prostate','vesicles','vas','testes','penis','urethra'}
ORDER=['skin','breasts','omentum','urethra','appendix','rectum','discs','innerear','aorta','cava','pulmonary','heart','kidneys','ureters','larynx','trachea','bronchi','esophagus']   # tested first
