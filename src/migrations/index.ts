import * as migration_20260906_150718_inicial from './20260906_150718_inicial';
import * as migration_20260909_231143_atlas from './20260909_231143_atlas';
import * as migration_20260910_125744_catalogos_del_simulador from './20260910_125744_catalogos_del_simulador';
import * as migration_20260910_125801_caso_quirurgico from './20260910_125801_caso_quirurgico';
import * as migration_20260910_132203_tolerancia_diastasis from './20260910_132203_tolerancia_diastasis';
import * as migration_20260912_212708_bandeja_y_modelo_de_instrumento from './20260912_212708_bandeja_y_modelo_de_instrumento';
import * as migration_20260913_033442_actividad_una_fila_por_ficha from './20260913_033442_actividad_una_fila_por_ficha';
import * as migration_20260913_041920_objetivo_de_los_pasos_antiguos from './20260913_041920_objetivo_de_los_pasos_antiguos';
import * as migration_20260913_043401_ultimo_administrador_activo from './20260913_043401_ultimo_administrador_activo';
import * as migration_20260913_111605_pose_del_modelo_complicaciones_y_fuera_el_mapa from './20260913_111605_pose_del_modelo_complicaciones_y_fuera_el_mapa';
import * as migration_20260913_134259_pose_del_bloque_hereda_del_catalogo from './20260913_134259_pose_del_bloque_hereda_del_catalogo';
import * as migration_20260914_201156_solicitudes_de_cuenta_y_difusiones from './20260914_201156_solicitudes_de_cuenta_y_difusiones';
import * as migration_20260927_004316_revision_de_contenido from './20260927_004316_revision_de_contenido';
import * as migration_20260930_211204_ingesta_procedencia_y_notas from './20260930_211204_ingesta_procedencia_y_notas';
import * as migration_20260930_211905_registro_de_acciones_y_tiempo_activo from './20260930_211905_registro_de_acciones_y_tiempo_activo';
import * as migration_20261002_144044_instrumento_propuesto from './20261002_144044_instrumento_propuesto';
import * as migration_20261002_151329_reinicio_de_clave_payload_3_90 from './20261002_151329_reinicio_de_clave_payload_3_90';
import * as migration_20261006_232958_modulos_en_mantencion from './20261006_232958_modulos_en_mantencion';
import * as migration_20261007_060514_comentarios_del_taller from './20261007_060514_comentarios_del_taller';
import * as migration_20261007_140233_requisitos_del_buzon from './20261007_140233_requisitos_del_buzon';
import * as migration_20261008_210126_instrumental_con_categoria from './20261008_210126_instrumental_con_categoria';
import * as migration_20261010_000243_implantes_y_categorias from './20261010_000243_implantes_y_categorias';
import * as migration_20261010_040353_objetivos_de_perforacion_y_fijacion from './20261010_040353_objetivos_de_perforacion_y_fijacion';
import * as migration_20261010_042311_tratamiento_de_los_casos_ao from './20261010_042311_tratamiento_de_los_casos_ao';
import * as migration_20261017_152409_tipos_de_ficha_y_avisos_de_catalogo from './20261017_152409_tipos_de_ficha_y_avisos_de_catalogo';
import * as migration_20261017_161451_estructuras_anatomicas from './20261017_161451_estructuras_anatomicas';
import * as migration_20261017_223757_planos_en_los_pasos from './20261017_223757_planos_en_los_pasos';
import * as migration_20261017_231443_abordaje_de_las_estructuras from './20261017_231443_abordaje_de_las_estructuras';
import * as migration_20261020_221621_tabla_de_vera_health from './20261020_221621_tabla_de_vera_health';
import * as migration_20261020_223951_modelos_en_dos_carpetas from './20261020_223951_modelos_en_dos_carpetas';
import * as migration_20261020_225415_bandeja_completa_o_acotada from './20261020_225415_bandeja_completa_o_acotada';
import * as migration_20261020_225911_insumos_del_recorrido from './20261020_225911_insumos_del_recorrido';
import * as migration_20261021_000946_orificios_y_largo_del_instrumento from './20261021_000946_orificios_y_largo_del_instrumento';
import * as migration_20261021_002506_reduccion_automatica_del_recorrido from './20261021_002506_reduccion_automatica_del_recorrido';
import * as migration_20261021_004947_tipo_de_tornillo_del_instrumento from './20261021_004947_tipo_de_tornillo_del_instrumento';
import * as migration_20261021_011607_exige_compresion_del_paso from './20261021_011607_exige_compresion_del_paso';
import * as migration_20261021_013149_radiografia_postoperatoria_del_recorrido from './20261021_013149_radiografia_postoperatoria_del_recorrido';
import * as migration_20261022_135032_equipo_del_inicio from './20261022_135032_equipo_del_inicio';
import * as migration_20261024_160000_rol_fascia from './20261024_160000_rol_fascia';
import * as migration_20261102_232628_medios_de_la_pagina from './20261102_232628_medios_de_la_pagina';
import * as migration_20261102_235443_cotizaciones from './20261102_235443_cotizaciones';
import * as migration_20261103_002330_etapa_de_formacion from './20261103_002330_etapa_de_formacion';
import * as migration_20261103_005145_bienvenida_y_seccion from './20261103_005145_bienvenida_y_seccion';
import * as migration_20261103_033928_firmas_de_la_ficha from './20261103_033928_firmas_de_la_ficha';
import * as migration_20261103_222204_posicion_reducida_de_las_piezas from './20261103_222204_posicion_reducida_de_las_piezas';
import * as migration_20261104_034906_privacidad_modos_y_avance from './20261104_034906_privacidad_modos_y_avance';
import * as migration_20261105_185336_topes_por_plano from './20261105_185336_topes_por_plano';
import * as migration_20261105_193153_tornillos_por_fragmento_y_nota_del_servidor from './20261105_193153_tornillos_por_fragmento_y_nota_del_servidor';
import * as migration_20261105_204916_rol_vaso_y_nervio from './20261105_204916_rol_vaso_y_nervio';
import * as migration_20261105_222046_manguito_y_tiempos from './20261105_222046_manguito_y_tiempos';
import * as migration_20261115_004640_campo_quirurgico_y_tema from './20261115_004640_campo_quirurgico_y_tema';
import * as migration_20261115_130004_datos_sin_prefijo from './20261115_130004_datos_sin_prefijo';
import * as migration_20261115_224829_formato_de_los_casos from './20261115_224829_formato_de_los_casos';
import * as migration_20261115_225931_resoluciones_de_referencia from './20261115_225931_resoluciones_de_referencia';
import * as migration_20261115_234719_modelo_con_su_preparacion from './20261115_234719_modelo_con_su_preparacion';
import * as migration_20261116_002803_sesion_unica_y_entradas from './20261116_002803_sesion_unica_y_entradas';
import * as migration_20261116_033200_estado_compartido from './20261116_033200_estado_compartido';
import * as migration_20261116_091012_instituciones from './20261116_091012_instituciones';
import * as migration_20261116_150000_barrera_de_instituciones from './20261116_150000_barrera_de_instituciones';
import * as migration_20261116_160000_codigo_de_invitacion from './20261116_160000_codigo_de_invitacion';
import * as migration_20261116_170000_bloqueo_de_instituciones from './20261116_170000_bloqueo_de_instituciones';
import * as migration_20261116_180000_soporte_en_el_registro from './20261116_180000_soporte_en_el_registro';
import * as migration_20261116_190000_avisos_y_lugares_de_difusion from './20261116_190000_avisos_y_lugares_de_difusion';
import * as migration_20261128_120000_cintilla_iliotibial_como_fascia from './20261128_120000_cintilla_iliotibial_como_fascia';

export const migrations = [
  {
    up: migration_20260906_150718_inicial.up,
    down: migration_20260906_150718_inicial.down,
    name: '20260906_150718_inicial',
  },
  {
    up: migration_20260909_231143_atlas.up,
    down: migration_20260909_231143_atlas.down,
    name: '20260909_231143_atlas',
  },
  {
    up: migration_20260910_125744_catalogos_del_simulador.up,
    down: migration_20260910_125744_catalogos_del_simulador.down,
    name: '20260910_125744_catalogos_del_simulador',
  },
  {
    up: migration_20260910_125801_caso_quirurgico.up,
    down: migration_20260910_125801_caso_quirurgico.down,
    name: '20260910_125801_caso_quirurgico',
  },
  {
    up: migration_20260910_132203_tolerancia_diastasis.up,
    down: migration_20260910_132203_tolerancia_diastasis.down,
    name: '20260910_132203_tolerancia_diastasis',
  },
  {
    up: migration_20260912_212708_bandeja_y_modelo_de_instrumento.up,
    down: migration_20260912_212708_bandeja_y_modelo_de_instrumento.down,
    name: '20260912_212708_bandeja_y_modelo_de_instrumento',
  },
  {
    up: migration_20260913_033442_actividad_una_fila_por_ficha.up,
    down: migration_20260913_033442_actividad_una_fila_por_ficha.down,
    name: '20260913_033442_actividad_una_fila_por_ficha',
  },
  {
    up: migration_20260913_041920_objetivo_de_los_pasos_antiguos.up,
    down: migration_20260913_041920_objetivo_de_los_pasos_antiguos.down,
    name: '20260913_041920_objetivo_de_los_pasos_antiguos',
  },
  {
    up: migration_20260913_043401_ultimo_administrador_activo.up,
    down: migration_20260913_043401_ultimo_administrador_activo.down,
    name: '20260913_043401_ultimo_administrador_activo',
  },
  {
    up: migration_20260913_111605_pose_del_modelo_complicaciones_y_fuera_el_mapa.up,
    down: migration_20260913_111605_pose_del_modelo_complicaciones_y_fuera_el_mapa.down,
    name: '20260913_111605_pose_del_modelo_complicaciones_y_fuera_el_mapa',
  },
  {
    up: migration_20260913_134259_pose_del_bloque_hereda_del_catalogo.up,
    down: migration_20260913_134259_pose_del_bloque_hereda_del_catalogo.down,
    name: '20260913_134259_pose_del_bloque_hereda_del_catalogo',
  },
  {
    up: migration_20260914_201156_solicitudes_de_cuenta_y_difusiones.up,
    down: migration_20260914_201156_solicitudes_de_cuenta_y_difusiones.down,
    name: '20260914_201156_solicitudes_de_cuenta_y_difusiones',
  },
  {
    up: migration_20260927_004316_revision_de_contenido.up,
    down: migration_20260927_004316_revision_de_contenido.down,
    name: '20260927_004316_revision_de_contenido',
  },
  {
    up: migration_20260930_211204_ingesta_procedencia_y_notas.up,
    down: migration_20260930_211204_ingesta_procedencia_y_notas.down,
    name: '20260930_211204_ingesta_procedencia_y_notas',
  },
  {
    up: migration_20260930_211905_registro_de_acciones_y_tiempo_activo.up,
    down: migration_20260930_211905_registro_de_acciones_y_tiempo_activo.down,
    name: '20260930_211905_registro_de_acciones_y_tiempo_activo',
  },
  {
    up: migration_20261002_144044_instrumento_propuesto.up,
    down: migration_20261002_144044_instrumento_propuesto.down,
    name: '20261002_144044_instrumento_propuesto',
  },
  {
    up: migration_20261002_151329_reinicio_de_clave_payload_3_90.up,
    down: migration_20261002_151329_reinicio_de_clave_payload_3_90.down,
    name: '20261002_151329_reinicio_de_clave_payload_3_90',
  },
  {
    up: migration_20261006_232958_modulos_en_mantencion.up,
    down: migration_20261006_232958_modulos_en_mantencion.down,
    name: '20261006_232958_modulos_en_mantencion',
  },
  {
    up: migration_20261007_060514_comentarios_del_taller.up,
    down: migration_20261007_060514_comentarios_del_taller.down,
    name: '20261007_060514_comentarios_del_taller',
  },
  {
    up: migration_20261007_140233_requisitos_del_buzon.up,
    down: migration_20261007_140233_requisitos_del_buzon.down,
    name: '20261007_140233_requisitos_del_buzon',
  },
  {
    up: migration_20261008_210126_instrumental_con_categoria.up,
    down: migration_20261008_210126_instrumental_con_categoria.down,
    name: '20261008_210126_instrumental_con_categoria',
  },
  {
    up: migration_20261010_000243_implantes_y_categorias.up,
    down: migration_20261010_000243_implantes_y_categorias.down,
    name: '20261010_000243_implantes_y_categorias',
  },
  {
    up: migration_20261010_040353_objetivos_de_perforacion_y_fijacion.up,
    down: migration_20261010_040353_objetivos_de_perforacion_y_fijacion.down,
    name: '20261010_040353_objetivos_de_perforacion_y_fijacion',
  },
  {
    up: migration_20261010_042311_tratamiento_de_los_casos_ao.up,
    down: migration_20261010_042311_tratamiento_de_los_casos_ao.down,
    name: '20261010_042311_tratamiento_de_los_casos_ao',
  },
  {
    up: migration_20261017_152409_tipos_de_ficha_y_avisos_de_catalogo.up,
    down: migration_20261017_152409_tipos_de_ficha_y_avisos_de_catalogo.down,
    name: '20261017_152409_tipos_de_ficha_y_avisos_de_catalogo',
  },
  {
    up: migration_20261017_161451_estructuras_anatomicas.up,
    down: migration_20261017_161451_estructuras_anatomicas.down,
    name: '20261017_161451_estructuras_anatomicas',
  },
  {
    up: migration_20261017_223757_planos_en_los_pasos.up,
    down: migration_20261017_223757_planos_en_los_pasos.down,
    name: '20261017_223757_planos_en_los_pasos',
  },
  {
    up: migration_20261017_231443_abordaje_de_las_estructuras.up,
    down: migration_20261017_231443_abordaje_de_las_estructuras.down,
    name: '20261017_231443_abordaje_de_las_estructuras',
  },
  {
    up: migration_20261020_221621_tabla_de_vera_health.up,
    down: migration_20261020_221621_tabla_de_vera_health.down,
    name: '20261020_221621_tabla_de_vera_health',
  },
  {
    up: migration_20261020_223951_modelos_en_dos_carpetas.up,
    down: migration_20261020_223951_modelos_en_dos_carpetas.down,
    name: '20261020_223951_modelos_en_dos_carpetas',
  },
  {
    up: migration_20261020_225415_bandeja_completa_o_acotada.up,
    down: migration_20261020_225415_bandeja_completa_o_acotada.down,
    name: '20261020_225415_bandeja_completa_o_acotada',
  },
  {
    up: migration_20261020_225911_insumos_del_recorrido.up,
    down: migration_20261020_225911_insumos_del_recorrido.down,
    name: '20261020_225911_insumos_del_recorrido',
  },
  {
    up: migration_20261021_000946_orificios_y_largo_del_instrumento.up,
    down: migration_20261021_000946_orificios_y_largo_del_instrumento.down,
    name: '20261021_000946_orificios_y_largo_del_instrumento',
  },
  {
    up: migration_20261021_002506_reduccion_automatica_del_recorrido.up,
    down: migration_20261021_002506_reduccion_automatica_del_recorrido.down,
    name: '20261021_002506_reduccion_automatica_del_recorrido',
  },
  {
    up: migration_20261021_004947_tipo_de_tornillo_del_instrumento.up,
    down: migration_20261021_004947_tipo_de_tornillo_del_instrumento.down,
    name: '20261021_004947_tipo_de_tornillo_del_instrumento',
  },
  {
    up: migration_20261021_011607_exige_compresion_del_paso.up,
    down: migration_20261021_011607_exige_compresion_del_paso.down,
    name: '20261021_011607_exige_compresion_del_paso',
  },
  {
    up: migration_20261021_013149_radiografia_postoperatoria_del_recorrido.up,
    down: migration_20261021_013149_radiografia_postoperatoria_del_recorrido.down,
    name: '20261021_013149_radiografia_postoperatoria_del_recorrido',
  },
  {
    up: migration_20261022_135032_equipo_del_inicio.up,
    down: migration_20261022_135032_equipo_del_inicio.down,
    name: '20261022_135032_equipo_del_inicio',
  },
  {
    up: migration_20261024_160000_rol_fascia.up,
    down: migration_20261024_160000_rol_fascia.down,
    name: '20261024_160000_rol_fascia',
  },
  {
    up: migration_20261102_232628_medios_de_la_pagina.up,
    down: migration_20261102_232628_medios_de_la_pagina.down,
    name: '20261102_232628_medios_de_la_pagina',
  },
  {
    up: migration_20261102_235443_cotizaciones.up,
    down: migration_20261102_235443_cotizaciones.down,
    name: '20261102_235443_cotizaciones',
  },
  {
    up: migration_20261103_002330_etapa_de_formacion.up,
    down: migration_20261103_002330_etapa_de_formacion.down,
    name: '20261103_002330_etapa_de_formacion',
  },
  {
    up: migration_20261103_005145_bienvenida_y_seccion.up,
    down: migration_20261103_005145_bienvenida_y_seccion.down,
    name: '20261103_005145_bienvenida_y_seccion',
  },
  {
    up: migration_20261103_033928_firmas_de_la_ficha.up,
    down: migration_20261103_033928_firmas_de_la_ficha.down,
    name: '20261103_033928_firmas_de_la_ficha',
  },
  {
    up: migration_20261103_222204_posicion_reducida_de_las_piezas.up,
    down: migration_20261103_222204_posicion_reducida_de_las_piezas.down,
    name: '20261103_222204_posicion_reducida_de_las_piezas',
  },
  {
    up: migration_20261104_034906_privacidad_modos_y_avance.up,
    down: migration_20261104_034906_privacidad_modos_y_avance.down,
    name: '20261104_034906_privacidad_modos_y_avance',
  },
  {
    up: migration_20261105_185336_topes_por_plano.up,
    down: migration_20261105_185336_topes_por_plano.down,
    name: '20261105_185336_topes_por_plano',
  },
  {
    up: migration_20261105_193153_tornillos_por_fragmento_y_nota_del_servidor.up,
    down: migration_20261105_193153_tornillos_por_fragmento_y_nota_del_servidor.down,
    name: '20261105_193153_tornillos_por_fragmento_y_nota_del_servidor',
  },
  {
    up: migration_20261105_204916_rol_vaso_y_nervio.up,
    down: migration_20261105_204916_rol_vaso_y_nervio.down,
    name: '20261105_204916_rol_vaso_y_nervio',
  },
  {
    up: migration_20261105_222046_manguito_y_tiempos.up,
    down: migration_20261105_222046_manguito_y_tiempos.down,
    name: '20261105_222046_manguito_y_tiempos',
  },
  {
    up: migration_20261115_004640_campo_quirurgico_y_tema.up,
    down: migration_20261115_004640_campo_quirurgico_y_tema.down,
    name: '20261115_004640_campo_quirurgico_y_tema',
  },
  {
    up: migration_20261115_130004_datos_sin_prefijo.up,
    down: migration_20261115_130004_datos_sin_prefijo.down,
    name: '20261115_130004_datos_sin_prefijo',
  },
  {
    up: migration_20261115_224829_formato_de_los_casos.up,
    down: migration_20261115_224829_formato_de_los_casos.down,
    name: '20261115_224829_formato_de_los_casos',
  },
  {
    up: migration_20261115_225931_resoluciones_de_referencia.up,
    down: migration_20261115_225931_resoluciones_de_referencia.down,
    name: '20261115_225931_resoluciones_de_referencia',
  },
  {
    up: migration_20261115_234719_modelo_con_su_preparacion.up,
    down: migration_20261115_234719_modelo_con_su_preparacion.down,
    name: '20261115_234719_modelo_con_su_preparacion',
  },
  {
    up: migration_20261116_002803_sesion_unica_y_entradas.up,
    down: migration_20261116_002803_sesion_unica_y_entradas.down,
    name: '20261116_002803_sesion_unica_y_entradas',
  },
  {
    up: migration_20261116_033200_estado_compartido.up,
    down: migration_20261116_033200_estado_compartido.down,
    name: '20261116_033200_estado_compartido',
  },
  {
    up: migration_20261116_091012_instituciones.up,
    down: migration_20261116_091012_instituciones.down,
    name: '20261116_091012_instituciones',
  },
  {
    up: migration_20261116_150000_barrera_de_instituciones.up,
    down: migration_20261116_150000_barrera_de_instituciones.down,
    name: '20261116_150000_barrera_de_instituciones',
  },
  {
    up: migration_20261116_160000_codigo_de_invitacion.up,
    down: migration_20261116_160000_codigo_de_invitacion.down,
    name: '20261116_160000_codigo_de_invitacion',
  },
  {
    up: migration_20261116_170000_bloqueo_de_instituciones.up,
    down: migration_20261116_170000_bloqueo_de_instituciones.down,
    name: '20261116_170000_bloqueo_de_instituciones',
  },
  {
    up: migration_20261116_180000_soporte_en_el_registro.up,
    down: migration_20261116_180000_soporte_en_el_registro.down,
    name: '20261116_180000_soporte_en_el_registro',
  },
  {
    up: migration_20261116_190000_avisos_y_lugares_de_difusion.up,
    down: migration_20261116_190000_avisos_y_lugares_de_difusion.down,
    name: '20261116_190000_avisos_y_lugares_de_difusion',
  },
  {
    up: migration_20261128_120000_cintilla_iliotibial_como_fascia.up,
    down: migration_20261128_120000_cintilla_iliotibial_como_fascia.down,
    name: '20261128_120000_cintilla_iliotibial_como_fascia',
  },
];
